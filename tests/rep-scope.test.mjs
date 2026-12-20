import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { today, addDays } from '../appointments.mjs'
import { summary, phase } from '../src/sales-plan.js'

const origin = 'https://crm.example'
const buyer = {
  company: 'Sample Distribution Limited',
  name: 'Fictional Customer',
  email: 'dispatch@example.org',
  service: 'Managed Core',
  message: 'InboxOnlyBuyerMessage',
  phone: '+353 1 555 0199',
  consent: true,
}
const ref = ({ id, revision }) => ({ id, revision })
const act = (item, action, fields = {}) => ({ action, ...ref(item), ...fields })
const edit = (item, changes) => act(item, 'save', { changes: { ...item, ...changes } })
const select = ({ items }, id) => {
  const account = items.find((a) => a.id === id)
  assert.ok(account, 'Missing expected account ' + id)
  return account
}
const ids = ({ items }) => items.map((item) => item.id).sort((a, b) => a - b)
const restricted = [403, 404]
const invalid = [400, 403, 404, 409, 422]

// Start a real server per test. No production contacts, directory or outbound notifications.
async function fixture(t) {
  const folder = await mkdtemp(join(tmpdir(), 'foldline-rep-scope-'))
  const day = today()
  const password = randomUUID()
  const rows = [
    ['1', 'DirectoryOnly Limited', 'Cork', '4941', '2014-12-01', addDays(day, -60), addDays(day, -180)],
  ]
  await writeFile(join(folder, 'cro-companies.json'), JSON.stringify({ version: 1, asOf: day, rows }))
  const server = spawn(process.execPath, ['server.mjs'], {
    cwd: new URL('../', import.meta.url),
    env: {
      HOST: '127.0.0.1',
      PORT: '0',
      ADMIN_PASSWORD: password,
      DATA_DIR: folder,
      PUBLIC_ORIGIN: origin,
      TEAM_ALERTS: 'false',
    },
  })
  t.after(async () => {
    if (server.exitCode === null && server.signalCode === null) {
      const closed = once(server, 'close')
      server.kill()
      await closed
    }
    await rm(folder, { recursive: true, force: true })
  })
  const address = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => server.kill(), 15000)
    let log = ''
    server.once('error', reject)
    server.once('close', () => {
      clearTimeout(timer)
      reject(new Error('Server closed. ' + log))
    })
    server.stderr.on('data', (chunk) => (log += chunk))
    server.stdout.on('data', (chunk) => {
      const port = chunk.toString().match(/listening on port (\d+)/)?.[1]
      if (!port) return
      clearTimeout(timer)
      resolve('http://127.0.0.1:' + port + '/api')
    })
  })

  async function call(path, cookie, body, expected = 200, method = body ? 'POST' : 'GET') {
    const res = await fetch(address + path, {
      method,
      headers: { origin, ...(cookie && { cookie }), ...(body && { 'content-type': 'application/json' }) },
      body: JSON.stringify(body),
    })
    const data = await res.json()
    assert.ok(
      [expected].flat().includes(res.status),
      [method, path, body?.action, res.status, data.error].filter(Boolean).join(' '),
    )
    if (!res.ok) {
      assert.ok(data.error)
      assert.ok(!data.items)
    }
    if (res.ok && ['/admin/login', '/admin/rep/activate'].includes(path)) {
      return res.headers.get('set-cookie').split(';')[0]
    }
    return data
  }

  const ownerCookie = await call('/admin/login', '', { password })
  const team = (body) => call('/admin/team', ownerCookie, body)
  const owner = (body, status) => call('/admin/sales', ownerCookie, body, status)
  async function prepare(name) {
    const email = name.toLowerCase() + '@example.org'
    const { token, reps } = await team({ action: 'create', name, email })
    const { id } = reps.find((entry) => entry.email === email)
    async function activate() {
      const cookie = await call('/admin/rep/activate', '', { token, password: randomUUID() })
      const sales = (body, status) => call('/admin/rep/sales', cookie, body, status)
      return { id, cookie, sales, email }
    }
    return { id, activate }
  }
  const rep = async (name) => (await prepare(name)).activate()
  const assign = (repId, accounts, status) =>
    owner({ action: 'assign', repId, accounts: accounts.map(ref) }, status)
  const add = async (actor, company = buyer.company) => {
    const result = await actor({ action: 'add', company, channel: 'Referral' })
    return select(result, result.id)
  }
  const update = async (actor, item, patch) => select(await actor(edit(item, patch)), item.id)
  const ready = async (actor) =>
    update(actor, await add(actor), {
      stage: 'Ready',
      permission: 'Requested call',
      proof: 'Buyer asked for a callback at the workshop',
      agreedOn: day,
      contact: buyer.email,
      next: 'Agree a call time',
      due: day,
      plan: 'Core',
      fee: 4000,
    })
  return { day, call, ownerCookie, owner, team, rep, prepare, assign, add, update, ready }
}

test('reps see only assigned accounts and cannot access owner tools or other reps’ records', async (t) => {
  const { call, rep, owner, add, ownerCookie, update } = await fixture(t)
  const a = await rep('TestA')
  const b = await rep('TestB')
  const own = await add(a.sales, 'Account A Limited')
  const other = await add(b.sales, 'Account B Limited')
  const privateItem = await update(owner, await add(owner, 'OwnerOnly Limited'), {
    notes: 'OwnerOnlyNotes',
    owner: 'TestA',
  })
  const list = await a.sales()
  assert.deepEqual(ids(list), [own.id])
  assert.deepEqual(ids(await b.sales()), [other.id])
  assert.deepEqual(ids(await owner()), [own.id, other.id, privateItem.id])
  assert.equal(select(await owner(), own.id).repId, a.id)
  const payload = JSON.stringify(list)
  for (const marker of ['OwnerOnly', other.company, b.email, 'DirectoryOnly'])
    assert.ok(!payload.includes(marker))
  await call('/admin/rep/sales', '', undefined, 401)
  await call('/admin/rep/sales', ownerCookie, undefined, [401, 403])
  for (const path of ['sales', 'team', 'enquiries', 'availability', 'blog']) {
    await call('/admin/' + path, a.cookie, undefined, [401, 403])
  }
  await call('/admin/settings', a.cookie, { headline: 'Unauthorized' }, [401, 403], 'PATCH')
  await call('/admin/team', a.cookie, { action: 'disable', id: b.id }, [401, 403])
  for (const request of [
    { action: 'generate', limit: 1 },
    { action: 'schedule', enabled: true },
    { action: 'pick', key: 'cro:1' },
    { action: 'incoming', enquiryId: 1 },
    { action: 'assign', accounts: [ref(other)], repId: a.id },
    act(own, 'delete'),
    act(own, 'incoming', { enquiryId: 1 }),
  ]) {
    await a.sales(request, restricted)
  }
  for (const item of [other, privateItem]) {
    const before = select(await owner(), item.id)
    for (const action of ['save', 'block', 'invite', 'book', 'revoke']) {
      const denied = await a.sales(
        act(item, action, { changes: { ...item, notes: 'Overwrite' } }),
        restricted,
      )
      assert.ok(!JSON.stringify(denied).includes(item.company))
    }
    assert.deepEqual(select(await owner(), item.id), before)
  }
  const spoof = edit(own, { owner: 'TestB', repId: b.id, notes: 'New comment' })
  await a.sales({ ...spoof, repId: b.id }, [200, 400, 403])
  assert.equal(select(await owner(), own.id).repId, a.id)
  assert.deepEqual(ids(await b.sales()), [other.id])
})

test('assignment requires live reps, rolls back stale batches and invalidates prior access', async (t) => {
  const { prepare, owner, team, assign, add, update } = await fixture(t)
  const pending = await prepare('TestA')
  const first = await add(owner, 'First Ltd')
  const second = await add(owner, 'Second Ltd')
  await assign(pending.id, [first], invalid)
  const a = await pending.activate()
  const revised = await update(owner, second, { notes: 'Saved by the manager' })
  await assign(a.id, [first, second], 409)
  assert.deepEqual(ids(await a.sales()), [])
  assert.deepEqual(select(await owner(), first.id), first)
  await assign(a.id, [first, revised])
  const accounts = await a.sales()
  assert.deepEqual(ids(accounts), [first.id, second.id])
  const old = select(accounts, first.id)
  const fresh = await update(a.sales, old, { notes: 'Buyer requested a follow-up' })
  await a.sales(edit(old, { notes: 'Stale change' }), 409)
  assert.equal(select(await owner(), old.id).notes, fresh.notes)
  await assign(null, [fresh])
  await a.sales(edit(fresh, { notes: 'Too late' }), restricted)
  assert.deepEqual(ids(await a.sales()), [second.id])
  const removed = select(await owner(), first.id)
  assert.equal(removed.repId, null)
  await team({ action: 'disable', id: a.id })
  await a.sales(undefined, 401)
  await assign(a.id, [removed], invalid)
})

test('reassignment and access revocation retire outstanding buyer invitations', async (t) => {
  const { rep, ready, owner, assign, team, call } = await fixture(t)
  const a = await rep('TestA')
  const b = await rep('TestB')
  const account = await ready(a.sales)
  const issued = await a.sales(act(account, 'invite'))
  const slot = issued.slots[0]
  await assign(b.id, [select(issued, account.id)])
  assert.deepEqual(ids(await a.sales()), [])
  await call('/enquiries', '', { ...buyer, slot, invite: issued.invite }, 410)
  const transferred = select(await b.sales(), account.id)
  assert.equal(transferred.inviteUntil, '')
  const next = await b.sales(act(transferred, 'invite'))
  assert.ok(next.invite)
  await team({ action: 'reset', id: b.id })
  await b.sales(undefined, 401)
  await call('/enquiries', '', { ...buyer, slot, invite: next.invite }, 410)
  assert.ok((await owner()).slots.includes(slot))
})

test('a rep can book a permitted call without being granted inbox or client thread access', async (t) => {
  const { rep, owner, call, ready, ownerCookie } = await fixture(t)
  const a = await rep('TestA')
  const b = await rep('TestB')
  const readyItem = await ready(a.sales)
  const { slots } = await a.sales()
  await a.sales(act(readyItem, 'book', { slot: slots[0], phone: buyer.phone, name: buyer.name }), invalid)
  const booked = await a.sales(
    act(readyItem, 'book', { slot: slots[0], phone: buyer.phone, name: buyer.name, confirmed: true }),
  )
  assert.equal(select(booked, readyItem.id).stage, 'Booked')
  assert.ok(!(await owner()).slots.includes(slots[0]))
  const enquiryId = select(await owner(), readyItem.id).enquiryId
  await call('/admin/enquiries/' + enquiryId + '/messages', ownerCookie, { body: buyer.message })
  await call('/admin/enquiries/' + enquiryId, a.cookie, { notes: 'PrivateInboxNote' }, [401, 403], 'PATCH')
  const inbox = await call('/admin/enquiries', ownerCookie)
  assert.ok(JSON.stringify(inbox).includes(buyer.message))
  assert.ok(!JSON.stringify(await a.sales()).includes(buyer.message))
  assert.ok(!JSON.stringify(await b.sales()).includes(buyer.email))
  assert.deepEqual(ids(await b.sales()), [])
  const item = select(await a.sales(), readyItem.id)
  const blocked = select(await a.sales(act(item, 'block')), item.id)
  assert.ok(blocked.blocked)
  assert.equal(blocked.contact, '')
  assert.ok(select(await owner(), item.id).blocked)
})

test('freelancers can qualify opportunities but only the owner can propose terms and record revenue', async (t) => {
  const { rep, owner, update, ready, day } = await fixture(t)
  const a = await rep('TestA')
  const initial = await ready(a.sales)
  const work = {
    stage: 'Qualified',
    problem: 'Duplicate dispatch entry',
    impact: 'Late invoices',
    decision: 'Finance director signs next week',
    value: 120000,
  }
  await a.sales(edit(initial, work), invalid)
  const held = await update(a.sales, initial, { stage: 'Held', confirmed: true })
  const handoff = await update(a.sales, held, work)
  const proposal = { stage: 'Proposal' }
  await a.sales(edit(handoff, proposal), invalid)
  const offer = await update(owner, select(await owner(), handoff.id), proposal)
  const contract = {
    stage: 'Signed',
    confirmed: true,
    start: day,
    end: addDays(day, 364),
    reference: 'Internal-Contract-501',
  }
  await a.sales(edit(offer, contract), invalid)
  await a.sales(edit(offer, { notes: 'Changed proposal' }), invalid)
  const signed = await update(owner, offer, contract)
  const visible = await a.sales()
  assert.ok(!JSON.stringify(visible).includes(contract.reference))
  await a.sales(edit(signed, { stage: 'Ended', reasonLost: 'Closed' }), invalid)
  assert.deepEqual(select(await owner(), signed.id), signed)
})

test('one-off work uses the configured price and never contributes to managed starts or ARR', async (t) => {
  const { rep, ready, owner, update, day } = await fixture(t)
  const a = await rep('TestA')
  const initial = await ready(a.sales)
  const held = await update(a.sales, initial, {
    stage: 'Held',
    confirmed: true,
    plan: '',
    project: 'automationPrice',
    fee: 1,
  })
  assert.equal(held.fee, 1950)
  const q = await update(a.sales, held, {
    stage: 'Qualified',
    value: 9000,
    problem: 'Late receipts',
    decision: 'Site manager',
    impact: 'Ten missed items',
    rival: 'Consulting.ie',
    evaluation: 'Compare handover files',
  })
  const quote = await update(owner, select(await owner(), q.id), { stage: 'Proposal' })
  assert.equal(summary([quote], day).projectProposed, 1950)
  const won = await update(owner, quote, {
    stage: 'Signed',
    reference: 'ONCE-011',
    start: day,
    confirmed: true,
  })
  const totals = summary([won], day)
  assert.equal(phase(won, day), 'Won')
  assert.equal(totals.projectWon, 1950)
  assert.equal(totals.arr, 0)
  assert.equal(totals.progress.Live, 0)
  assert.equal(totals.progress.Qualified, 0)
  assert.equal(totals.progress.Proposal, 0)
})
