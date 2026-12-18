import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const password = 'Test-only password 9507!'
const origin = 'https://test.example'
const enquiry = {
  name: 'Rowan Kelly',
  company: 'Sample Ltd',
  email: 'rowan@example.com',
  service: 'Automation',
  message: 'Can you help with our dispatch process?',
  consent: true,
}

// Each test gets a real SQLite database, process and ephemeral loopback port.
async function fixture(t, { generatePassword = false } = {}) {
  const data = await mkdtemp(join(tmpdir(), 'foldline-test-'))
  let server, url
  async function stop() {
    if (!server?.pid || server.exitCode !== null || server.signalCode !== null) return
    const closed = once(server, 'close')
    server.kill()
    const force = setTimeout(() => server.kill('SIGKILL'), 3000)
    await closed
    clearTimeout(force)
  }
  t.after(async () => {
    await stop()
    await rm(data, { recursive: true, force: true })
  })

  async function start() {
    await stop()
    server = spawn(process.execPath, ['server.mjs'], {
      cwd: new URL('../', import.meta.url),
      env: {
        HOST: '127.0.0.1',
        PORT: '0',
        DATA_DIR: data,
        ...(!generatePassword && { ADMIN_PASSWORD: password }),
        PUBLIC_ORIGIN: origin,
      },
    })
    let log = ''
    const timer = setTimeout(() => server.kill('SIGKILL'), 10000)
    try {
      url = await new Promise((resolve, reject) => {
        server.on('error', reject)
        server.on('close', () => reject(new Error('Server failed to start. ' + log)))
        server.stderr.on('data', (chunk) => {
          log += chunk
        })
        server.stdout.on('data', (chunk) => {
          log += chunk
          const port = log.match(/listening on port (\d+)/i)?.[1]
          if (port) resolve('http://127.0.0.1:' + port + '/api')
        })
      })
    } finally {
      clearTimeout(timer)
    }
  }
  await start()

  async function api(
    path,
    { body, method = body ? 'POST' : 'GET', token, cookie, status = 200, headers } = {},
  ) {
    const res = await fetch(url + path, {
      method,
      headers: {
        origin,
        ...(cookie && { cookie }),
        ...(token && { authorization: 'Bearer ' + token }),
        ...(body && { 'content-type': 'application/json' }),
        ...headers,
      },
      body: JSON.stringify(body),
    })
    const result = await res.json()
    assert.ok([].concat(status).includes(res.status), [method, path, res.status, result.error].join(' '))
    if (!res.ok) assert.ok(result.error)
    if (path === '/admin/login' && res.ok) {
      const session = res.headers.get('set-cookie')
      assert.match(session, /HttpOnly/i)
      assert.match(session, /Secure/i)
      assert.match(session, /SameSite=(Strict|Lax)/i)
      return session.split(';')[0]
    }
    return result
  }
  return {
    api,
    data,
    login: () => api('/admin/login', { body: { password } }),
    restart: start,
    get: (path) => fetch(new URL(path, url)),
  }
}

test('the first-run password is stable, private and separate from the website', async (t) => {
  const { api, data, restart, get } = await fixture(t, { generatePassword: true })
  const file = join(data, 'admin-password.txt')
  const generated = (await readFile(file, 'utf8')).trim()
  assert.match(generated, /^[a-zA-Z0-9_-]{43}$/)
  assert.equal((await stat(file)).mode & 0o077, 0)
  const body = { password: generated }
  const cookie = await api('/admin/login', { body })
  await restart()
  await api('/admin/enquiries', { cookie, status: 401 })
  await api('/admin/login', { body })
  for (const path of [
    '/data/admin-password.txt',
    '/data/foldline.sqlite',
    '/server.mjs',
    '/..%2fserver.mjs',
  ]) {
    assert.equal((await get(path)).status, 404)
  }
})

test('the API rejects cross-site writes, unsupported content and repeated sign-in failures', async (t) => {
  const { api, login } = await fixture(t)
  await api('/enquiries', { body: enquiry, headers: { 'sec-fetch-site': 'cross-site' }, status: 403 })
  await api('/enquiries', { body: enquiry, headers: { 'content-type': 'text/plain' }, status: 415 })
  await api('/enquiries', { body: [enquiry], status: 400 })
  await api('/enquiries', { body: { ...enquiry, message: 'x'.repeat(66000) }, status: 413 })
  const cookie = await login()
  assert.equal((await api('/admin/enquiries', { cookie })).enquiries.length, 0)
  for (let i = 1; i <= 11; i++) {
    await api('/admin/login', { body: { password: 'incorrect' }, status: i <= 10 ? 401 : 429 })
  }
})

test('admin requires a valid session and same-origin writes, logout revokes access', async (t) => {
  const { api, login } = await fixture(t)
  await api('/admin/enquiries', { status: 401 })
  await api('/admin/login', { body: { password: 'bad password' }, status: 401 })
  const cookie = await login()
  await api('/admin/settings', {
    cookie,
    method: 'PATCH',
    body: { headline: 'Changed' },
    headers: { origin: 'https://another.example' },
    status: 403,
  })
  await api('/admin/logout', { cookie, body: {} })
  await api('/admin/enquiries', { cookie, status: 401 })
})

test('settings updates are partial, validated together and persist across restarts', async (t) => {
  const { api, login, restart } = await fixture(t)
  const original = await api('/settings')
  const auth = { cookie: await login(), method: 'PATCH' }
  const body = { reviewPrice: '995', legalName: 'Example Limited', phone: '+353 1 555 1234' }
  const settings = await api('/admin/settings', { ...auth, body })
  assert.deepEqual(settings, { ...original, ...body })
  for (const invalid of [{ reviewPrice: '0' }, { reviewPrice: '€49' }, { email: 'bad' }, { intro: '' }]) {
    await api('/admin/settings', { ...auth, body: { headline: 'Uncommitted', ...invalid }, status: 400 })
  }
  await restart()
  assert.deepEqual(await api('/settings'), settings)
})

test('client can see only their own thread, including replies but never private notes', async (t) => {
  const { api, login, restart } = await fixture(t)
  for (const invalid of [
    { consent: false },
    { email: 'bad' },
    { message: '  ' },
    { name: 'x'.repeat(101) },
  ]) {
    await api('/enquiries', { body: { ...enquiry, ...invalid }, status: 400 })
  }
  const { id, token, slot } = await api('/enquiries', { body: enquiry, status: 201 })
  assert.equal(slot, null)
  assert.ok(token.length >= 32)
  await api('/client', { status: 401 })
  await api('/client', { token: 'bad-token', status: 401 })
  const other = await api('/enquiries', { body: { ...enquiry, message: 'Separate query' }, status: 201 })
  const path = '/admin/enquiries/' + id
  const cookie = await login()
  const notes = 'Private comment for the delivery team'
  const updated = await api(path, {
    cookie,
    method: 'PATCH',
    body: { notes, status: 'In progress', owner: 'Kate', followUp: '2027-01-03' },
  })
  assert.equal(updated.notes, notes)
  assert.equal(updated.owner, 'Kate')
  assert.equal(updated.followUp, '2027-01-03')
  await api(path, { cookie, method: 'PATCH', body: { followUp: '2027-02-31' }, status: 400 })
  await api(path + '/messages', { cookie, body: { body: 'Which software?' } })
  const client = await api('/client/messages', { token, body: { body: 'Xero' } })
  assert.equal(client.status, 'In progress')
  assert.ok(!JSON.stringify(client).includes(notes))
  assert.ok(!('owner' in client || 'followUp' in client))
  assert.deepEqual(
    client.messages.map((m) => [m.author, m.body]),
    [
      ['client', enquiry.message],
      ['team', 'Which software?'],
      ['client', 'Xero'],
    ],
  )
  const separate = await api('/client', { token: other.token })
  assert.deepEqual(
    separate.messages.map((m) => m.body),
    ['Separate query'],
  )
  const rotated = await api(path + '/token', { cookie, body: {} })
  await restart()
  await api('/client', { token, status: 401 })
  const thread = await api('/client', { token: rotated.token })
  assert.equal(thread.id, id)
  assert.deepEqual(thread.messages, client.messages)
  const renewed = await login()
  const { enquiries } = await api('/admin/enquiries', { cookie: renewed })
  assert.equal(enquiries.length, 2)
  assert.equal(enquiries.find((record) => record.id === id).notes, notes)
  await api(path, { cookie: renewed, method: 'DELETE' })
  await api('/client', { token: rotated.token, status: 401 })
  assert.equal((await api('/admin/enquiries', { cookie: renewed })).enquiries.length, 1)
})

test('Dublin bookings respect blocked dates and reject simultaneous requests for the same slot', async (t) => {
  const { api, login } = await fixture(t)
  const cookie = await login()
  const { slots } = await api('/slots')
  assert.ok(slots.length > 1)
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Dublin',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  for (const slot of slots) {
    assert.match(time.format(new Date(slot)), /^(Mon|Tue|Wed|Thu|Fri) (09|10|11|12|14|15|16):(00|30)$/)
  }
  const day = slots[0].slice(0, 10)
  const block = (blockedDates) =>
    api('/admin/availability', { cookie, method: 'PATCH', body: { blockedDates } })
  await block([day])
  assert.deepEqual((await api('/admin/availability', { cookie })).blockedDates, [day])
  assert.ok(!(await api('/slots')).slots.some((slot) => slot.startsWith(day)))
  const body = { ...enquiry, phone: '+353 1 555 1234', slot: slots[0] }
  await api('/enquiries', { body, status: 409 })
  await block([])
  await api('/enquiries', { body: { ...enquiry, slot: slots[0] }, status: 400 })
  const attempts = await Promise.all([1, 2].map(() => api('/enquiries', { body, status: [201, 409] })))
  const booked = attempts.filter((item) => item.id)
  assert.equal(booked.length, 1)
  assert.equal(booked[0].slot, slots[0])
  assert.ok(!(await api('/slots')).slots.includes(slots[0]))
  const move = (slot) =>
    api('/admin/enquiries/' + booked[0].id, { cookie, method: 'PATCH', body: { slot } })
  await move(slots[1])
  assert.equal((await api('/client', { token: booked[0].token })).slot, slots[1])
  assert.ok((await api('/slots')).slots.includes(slots[0]))
  await move(null)
  assert.ok((await api('/slots')).slots.includes(slots[1]))
})

test('public HTML reflects settings without unsafe HTML, and sitemap excludes private paths', async (t) => {
  const { get, api, login } = await fixture(t)
  const cookie = await login()
  const intro = 'Example </div><script>alert(1)</script>'
  await api('/admin/settings', {
    cookie,
    method: 'PATCH',
    body: {
      intro,
      automationPrice: '2199',
      'answer-tools': 'Editable FAQ content',
      'summary-workflow-automation': 'Edited service content',
    },
  })
  const html = await (await get('/')).text()
  assert.match(html, /€2,199/)
  assert.match(html, /<p>Editable FAQ content<\/p>/)
  assert.match(html, /<p>Edited service content<\/p>/)
  assert.match(html, /Example &lt;\/div&gt;/)
  assert.ok(!html.includes('<script>alert(1)'))
  const xml = await (await get('/sitemap.xml')).text()
  assert.ok(xml.includes('https://test.example/services/workflow-automation'))
  assert.ok(!xml.includes('/admin') && !xml.includes('/client'))
  assert.equal((await get('/unknown')).status, 404)
})

const phone = '+353 1 555 1234'

test('two identical booking attempts with one submission key create one call and one conversation', async (t) => {
  const { api, login } = await fixture(t)
  const headers = { 'idempotency-key': crypto.randomUUID() }
  const slot = (await api('/slots')).slots[0]
  const body = { ...enquiry, slot, phone }
  const create = () => api('/enquiries', { body, headers, status: 201 })
  const [a, b] = await Promise.all([create(), create()])
  assert.deepEqual(a, b)
  assert.equal(a.slot, slot)
  const cookie = await login()
  const { enquiries } = await api('/admin/enquiries', { cookie })
  assert.equal(enquiries.length, 1)
  assert.equal(enquiries[0].messages.length, 1)
  assert.equal((await api('/client', { token: b.token })).id, a.id)
})

test('a lost enquiry receipt is recoverable after server restart with the same key and values', async (t) => {
  const { api, restart } = await fixture(t)
  const headers = { 'idempotency-key': crypto.randomUUID() }
  const original = await api('/enquiries', { body: enquiry, headers, status: 201 })
  await restart()
  const second = await api('/enquiries', {
    body: Object.fromEntries(Object.entries(enquiry).reverse()),
    headers,
    status: 201,
  })
  assert.deepEqual(second, original)
  await api('/enquiries', { body: { ...enquiry, email: 'different@example.com' }, headers, status: 409 })
  const different = await api('/enquiries', {
    body: enquiry,
    headers: { 'idempotency-key': crypto.randomUUID() },
    status: 201,
  })
  assert.notEqual(different.id, original.id)
  assert.notEqual(different.token, original.token)
})

test('invalid submission keys fail and failed validation does not burn a valid key', async (t) => {
  const { api } = await fixture(t)
  for (const key of ['', 'test', '00000000-0000-0000-0000-000000000000']) {
    await api('/enquiries', { body: enquiry, headers: { 'idempotency-key': key }, status: 400 })
  }
  const headers = { 'idempotency-key': crypto.randomUUID() }
  await api('/enquiries', { body: { ...enquiry, email: '' }, headers, status: 400 })
  const result = await api('/enquiries', { body: enquiry, headers, status: 201 })
  assert.equal(result.slot, null)
})

test('retries cannot recover a revoked link or recreate a deleted enquiry', async (t) => {
  const { api, login } = await fixture(t)
  const headers = { 'idempotency-key': crypto.randomUUID() }
  const original = await api('/enquiries', { body: enquiry, headers, status: 201 })
  const cookie = await login()
  const path = '/admin/enquiries/' + original.id
  await api(path + '/token', { body: {}, cookie })
  await api('/enquiries', { body: enquiry, headers, status: 409 })
  await api(path, { method: 'DELETE', cookie })
  await api('/enquiries', { body: enquiry, headers, status: 409 })
  assert.equal((await api('/admin/enquiries', { cookie })).enquiries.length, 0)
})

const appointment = (api, token, currentSlot, slot, status = 200) =>
  api('/client/appointment', { method: 'PATCH', token, body: { currentSlot, slot }, status })

test('private link can move then cancel a future call and leaves a visible record of both changes', async (t) => {
  const { api, login, restart } = await fixture(t)
  const [a, b] = (await api('/slots')).slots
  const headers = { 'idempotency-key': crypto.randomUUID() }
  const body = { ...enquiry, slot: a, phone }
  const { id, token } = await api('/enquiries', { body, headers, status: 201 })
  const moved = await appointment(api, token, a, b)
  assert.equal(moved.slot, b)
  assert.equal(moved.hasPhone, true)
  assert.equal(moved.id, id)
  assert.ok(!Object.hasOwn(moved, 'phone') && !Object.hasOwn(moved, 'notes'))
  assert.equal(moved.messages.at(-1).author, 'client')
  assert.match(moved.messages.at(-1).body, /moved my phone call/)
  assert.ok((await api('/slots')).slots.includes(a))
  assert.ok(!(await api('/slots')).slots.includes(b))
  await api('/enquiries', { body, headers, status: 409 })
  await restart()
  const check = await api('/client', { token })
  assert.equal(check.slot, b)
  const cancelled = await appointment(api, token, b, null)
  assert.equal(cancelled.slot, null)
  assert.match(cancelled.messages.at(-1).body, /cancelled my phone call/)
  assert.ok((await api('/slots')).slots.includes(b))
  await appointment(api, token, b, a, 409)
  const cookie = await login()
  const admin = (await api('/admin/enquiries', { cookie })).enquiries[0]
  assert.equal(admin.slot, null)
  assert.equal(admin.phone, phone)
  assert.deepEqual(admin.messages, cancelled.messages)
})

test('unverified, stale, malformed or cross-site appointment requests cannot release an existing call', async (t) => {
  const { api } = await fixture(t)
  const [a, b] = (await api('/slots')).slots
  const { token } = await api('/enquiries', { body: { ...enquiry, slot: a, phone }, status: 201 })
  const stranger = await api('/enquiries', { body: enquiry, status: 201 })
  assert.equal((await api('/client', { token: stranger.token })).hasPhone, false)
  await appointment(api, undefined, a, b, 401)
  await appointment(api, stranger.token, a, b, 409)
  await appointment(api, token, b, a, 409)
  await appointment(api, token, a, '', 400)
  await appointment(api, token, a, 'garbage', 400)
  await appointment(api, token, a, '2030-01-01T10:00:00Z', 409)
  for (const body of [{ slot: null }, { currentSlot: a }, { currentSlot: a, slot: null, notes: 'x' }]) {
    await api('/client/appointment', { token, method: 'PATCH', body, status: 400 })
  }
  await api('/client/appointment', {
    token,
    method: 'PATCH',
    body: { currentSlot: a, slot: b },
    headers: { origin: 'https://other.example' },
    status: 403,
  })
  const unchanged = await api('/client', { token })
  assert.equal(unchanged.slot, a)
  assert.equal(unchanged.messages.length, 1)
})

test('blocked days and calls taken by other clients cannot displace a booking', async (t) => {
  const { api, login } = await fixture(t)
  const slots = (await api('/slots')).slots
  const a = slots[0],
    b = slots[1],
    c = slots.at(-1)
  const first = await api('/enquiries', { body: { ...enquiry, slot: a, phone }, status: 201 })
  const second = await api('/enquiries', { body: { ...enquiry, slot: b, phone }, status: 201 })
  const cookie = await login()
  await api('/admin/availability', { cookie, method: 'PATCH', body: { blockedDates: [c.slice(0, 10)] } })
  await appointment(api, first.token, a, b, 409)
  await appointment(api, first.token, a, c, 409)
  assert.equal((await api('/client', { token: first.token })).slot, a)
  assert.equal((await api('/client', { token: second.token })).slot, b)
})

test('only one client can move into the same available slot and stale admin changes fail', async (t) => {
  const { api, login } = await fixture(t)
  const [a, b, c] = (await api('/slots')).slots
  const first = await api('/enquiries', { body: { ...enquiry, slot: a, phone }, status: 201 })
  const second = await api('/enquiries', { body: { ...enquiry, slot: b, phone }, status: 201 })
  const results = await Promise.all([
    appointment(api, first.token, a, c, [200, 409]),
    appointment(api, second.token, b, c, [200, 409]),
  ])
  assert.equal(results.filter((r) => r.slot === c).length, 1)
  const winner = results[0].slot === c ? first : second
  const cookie = await login()
  await api('/admin/enquiries/' + winner.id, {
    cookie,
    method: 'PATCH',
    body: { currentSlot: winner.slot, slot: null },
    status: 409,
  })
  assert.equal((await api('/client', { token: winner.token })).slot, c)
})

test('private links cannot change a past call or one scheduled without a phone number', async (t) => {
  const { api, login, data } = await fixture(t)
  const [a, b] = (await api('/slots')).slots
  const { token, id } = await api('/enquiries', { body: enquiry, status: 201 })
  const cookie = await login()
  await api('/admin/enquiries/' + id, { cookie, method: 'PATCH', body: { slot: a } })
  await appointment(api, token, a, b, 409)
  const past = '2020-03-02T09:00:00.000Z'
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(data, 'foldline.sqlite'))
  try {
    db.prepare('UPDATE enquiries SET phone=?, slot=? WHERE id=?').run(phone, past, id)
  } finally {
    db.close()
  }
  await appointment(api, token, past, null, 409)
  assert.equal((await api('/client', { token })).slot, past)
})

test('only published revisions reach the homepage, blog, article, RSS and sitemap', async (t) => {
  const { api, login, get, restart } = await fixture(t)
  await api('/admin/blog', { status: 401 })
  let cookie = await login()
  const endpoint = '/admin/blog'
  const { posts } = await api(endpoint, { cookie })
  const slug = 'dispatch-checklist-test'
  const path = '/blog/' + slug
  const source = posts.find((post) => post.live).article
  let revision = 0
  async function edit(action, title) {
    const article = {
      ...source, slug, title,
      sections: [{ title: 'Checks', paragraphs: [title + 'Body'] }],
    }
    const result = await api(endpoint, { cookie, body: { action, revision, article } })
    const saved = result.posts.find((post) => post.article.slug === slug)
    assert.equal(saved.revision, ++revision)
    assert.equal(saved.article.title, title)
  }
  async function checkPublic(title) {
    for (const route of ['/', '/blog', path, '/feed.xml', '/sitemap.xml', '/contact']) {
      const response = await get(route)
      assert.equal(response.status, route === path && !title ? 404 : 200, route)
      const text = await response.text()
      assert.doesNotMatch(text, /HiddenDispatchDraft/, route)
      const linked = Boolean(title) && route !== '/contact'
      const listed = linked && route !== '/sitemap.xml'
      for (const edition of ['DispatchEditionOne', 'DispatchEditionTwo']) {
        assert.equal(text.includes(edition), listed && title === edition, route + ' ' + edition)
        assert.equal(text.includes(edition + 'Body'), route === path && title === edition, route)
      }
      if (route === '/sitemap.xml' || route === '/feed.xml') {
        assert.equal(text.includes(origin + path), linked, route)
        assert.ok(text.includes(origin + '/blog/' + source.slug), route)
      }
    }
  }
  await edit('save', 'HiddenDispatchDraft')
  await checkPublic(null)
  await edit('publish', 'DispatchEditionOne')
  await checkPublic('DispatchEditionOne')
  await edit('save', 'HiddenDispatchDraft')
  await restart()
  await checkPublic('DispatchEditionOne')
  cookie = await login()
  await edit('publish', 'DispatchEditionTwo')
  await checkPublic('DispatchEditionTwo')
  await edit('unpublish', 'DispatchEditionTwo')
  await checkPublic(null)
})
