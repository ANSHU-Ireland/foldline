import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const origin = 'https://test.example'
const user = { name: 'Test Salesperson', email: 'rep@example.com' }
const prefix = '/api/admin/rep/'

async function fixture(t) {
  const data = await mkdtemp(join(tmpdir(), 'foldline-reps-'))
  const ownerPassword = randomUUID()
  let proc, server
  async function stop() {
    if (proc?.exitCode !== null || proc.signalCode !== null) return
    const closed = once(proc, 'close')
    proc.kill()
    await closed
  }
  async function restart() {
    await stop()
    proc = spawn(process.execPath, ['server.mjs'], {
      cwd: new URL('../', import.meta.url),
      env: {
        HOST: '127.0.0.1',
        PORT: '0',
        NODE_ENV: 'production',
        DATA_DIR: data,
        ADMIN_PASSWORD: ownerPassword,
        PUBLIC_ORIGIN: origin,
      },
    })
    let message = ''
    proc.stderr.on('data', (chunk) => {
      message += chunk
    })
    server = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => proc.kill(), 15000)
      proc.once('error', reject)
      proc.once('close', () => {
        clearTimeout(timer)
        reject(Error('Test server stopped. ' + message))
      })
      proc.stdout.on('data', (chunk) => {
        const match = /listening on port (\d+)/.exec(chunk)
        if (match) {
          clearTimeout(timer)
          resolve('http://127.0.0.1:' + match[1])
        }
      })
    })
  }
  t.after(async () => {
    await stop()
    await rm(data, { recursive: true, force: true })
  })
  await restart()
  const raw = async (path, body, cookie = '', source = origin) => {
    const response = await fetch(server + path, {
      method: body ? 'POST' : 'GET',
      headers: { origin: source, 'content-type': 'application/json', cookie },
      body: JSON.stringify(body),
    })
    const set = response.headers.get('set-cookie') || ''
    return { status: response.status, data: await response.json(), cookie: set.split(';')[0], set }
  }
  const call = async (path, body, cookie, status = 200, source) => {
    const result = await raw(path, body, cookie, source)
    assert.equal(result.status, status, path + ' ' + (result.data.error || ''))
    return result
  }
  const owner = (await call('/api/admin/login', { password: ownerPassword })).cookie
  const manage = async (body, status) => (await call('/api/admin/team', body, owner, status)).data
  const create = () => manage({ action: 'create', ...user })
  return { call, raw, owner, manage, create, restart, file: join(data, 'foldline.sqlite') }
}

test('only the owner can issue individual, expiring links and no password or setup token appears in the roster', async (t) => {
  const { call, manage, create, file } = await fixture(t)
  await call('/api/admin/team', undefined, '', 401)
  await call('/api/admin/team', { action: 'create', ...user }, '', 401)
  for (const invalid of [{ name: '' }, { email: 'unusable' }, { name: 'unsafe\nname' }]) {
    await manage({ action: 'create', ...user, ...invalid }, 400)
  }
  const { token, reps } = await create()
  assert.match(token, /^[\w-]{43}$/)
  assert.equal(reps[0].status, 'pending')
  assert.ok(Math.abs(Date.parse(reps[0].expiresAt) - Date.now() - 86400000) < 60000)
  await manage({ action: 'create', ...user, email: user.email.toUpperCase() }, 409)
  const db = new DatabaseSync(file)
  try {
    const pending = db.prepare('SELECT * FROM sales_reps').get()
    assert.equal(pending.setupDigest.length, 32)
    assert.equal(pending.verifier, null)
    assert.ok(!JSON.stringify(pending).includes(token))
    db.prepare('UPDATE sales_reps SET setupExpires=1').run()
  } finally {
    db.close()
  }
  await call(prefix + 'activate', { token, password: randomUUID() }, '', 410)
  const list = JSON.stringify(await manage())
  assert.ok(!list.includes(token))
  assert.doesNotMatch(list, /setupDigest|salt|verifier|password/)
})

test('activating a rep is atomic and separates sales sessions from the owner and other devices', async (t) => {
  const { call, raw, owner, create, manage, file } = await fixture(t)
  const { token } = await create()
  const password = randomUUID()
  await call(prefix + 'activate', { token, password: 'too short' }, '', 400)
  await call(prefix + 'activate', { token, password }, '', 403, 'https://elsewhere.example')
  const attempts = await Promise.all([
    raw(prefix + 'activate', { token, password }),
    raw(prefix + 'activate', { token, password }),
  ])
  assert.deepEqual(attempts.map((r) => r.status).sort(), [200, 410])
  const { data, cookie, set } = attempts.find((a) => a.status === 200)
  assert.match(
    set,
    /^foldline_rep=[\w-]{43}; Path=\/api\/admin\/rep; HttpOnly; SameSite=Lax; Max-Age=43200; Secure$/,
  )
  assert.deepEqual(data.rep, { id: 1, ...user })
  const row = (await manage()).reps[0]
  assert.equal(row.status, 'active')
  assert.equal(row.expiresAt, '')
  assert.ok(Date.parse(row.lastLogin) > 0)
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    const record = db.prepare('SELECT * FROM sales_reps').get()
    assert.equal(record.salt.length, 16)
    assert.equal(record.verifier.length, 32)
    assert.equal(record.setupDigest, null)
    assert.ok(!JSON.stringify(record).includes(password))
  } finally {
    db.close()
  }
  await call(prefix + 'session', undefined, owner, 401)
  for (const path of ['team', 'enquiries', 'availability', 'sales', 'blog']) {
    await call('/api/admin/' + path, undefined, cookie, 401)
  }
  await call('/api/admin/team', { action: 'disable', id: 1 }, cookie, 401)
  const second = await call(prefix + 'login', { email: user.email.toUpperCase(), password })
  assert.notEqual(cookie, second.cookie)
  assert.equal((await call(prefix + 'session', undefined, cookie)).data.rep.id, 1)
  const logout = await call(prefix + 'logout', {}, owner + '; ' + cookie)
  assert.match(logout.set, /^foldline_rep=; .*Max-Age=0/)
  await call(prefix + 'session', undefined, cookie, 401)
  await call(prefix + 'session', undefined, second.cookie)
  await manage()
})

test('manager reset and suspension invalidate every active session, previous credentials and outstanding setup links', async (t) => {
  const { call, manage, create } = await fixture(t)
  const first = await create()
  const id = first.reps[0].id
  const password = randomUUID()
  const creds = { email: user.email, password }
  const reset = () => manage({ action: 'reset', id })
  const disable = () => manage({ action: 'disable', id })
  const second = await reset()
  await call(prefix + 'activate', { token: first.token, password }, '', 410)
  const initial = await call(prefix + 'activate', { token: second.token, password })
  const other = await call(prefix + 'login', creds)
  const third = await reset()
  for (const device of [initial, other]) await call(prefix + 'session', undefined, device.cookie, 401)
  await call(prefix + 'login', creds, '', 401)
  const next = await call(prefix + 'activate', { token: third.token, password: randomUUID() })
  await call(prefix + 'login', creds, '', 401)
  const disabled = await disable()
  assert.equal(disabled.reps[0].status, 'disabled')
  assert.ok(!disabled.token)
  await call(prefix + 'session', undefined, next.cookie, 401)
  const outstanding = await reset()
  await disable()
  await call(prefix + 'activate', { token: outstanding.token, password }, '', 410)
})

test('sales identities survive process restart without retaining sessions or disclosing account existence', async (t) => {
  const { call, create, restart } = await fixture(t)
  const { token } = await create()
  const password = randomUUID()
  const { cookie } = await call(prefix + 'activate', { token, password })
  await restart()
  await call(prefix + 'session', undefined, cookie, 401)
  await call(prefix + 'login', { email: user.email, password })
  const response = await call(prefix + 'login', { email: user.email, password: randomUUID() }, '', 401)
  const missing = await call(prefix + 'login', { email: 'unlisted@example.com', password }, '', 401)
  assert.deepEqual(response.data, missing.data)
  for (let n = 0; n < 17; n++) await call(prefix + 'login', { email: user.email, password: '' }, '', 401)
  await call(prefix + 'login', { email: user.email, password: '' }, '', 429)
})
