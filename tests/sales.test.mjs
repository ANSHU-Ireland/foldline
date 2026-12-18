import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { addDays, today } from '../appointments.mjs'
import { mix, rates, summary, target } from '../src/sales-plan.js'

const password = 'Test-only password 9507!'
const origin = 'https://test.example'
const endpoint = '/admin/sales'
const enquiry = {
  name: 'Rowan Kelly',
  company: 'Sample Ltd',
  email: 'rowan@example.com',
  service: 'Managed Core',
  phone: '+353 1 555 0100',
  message: 'Can you help with our dispatch process?',
  consent: true,
}

// Each test gets a real SQLite database, process and ephemeral loopback port.
async function fixture(t) {
  const data = await mkdtemp(join(tmpdir(), 'foldline-test-'))
  // A deterministic miniature offline directory. Tests do not query or contact real organisations.
  const day = today()
  const rows = ['Logistics', 'Freight', 'Transport', 'Wholesale'].map((name, idx) => [
    String(idx + 1),
    'Test ' + name + ' Limited',
    idx === 3 ? 'Dublin' : 'Cork',
    idx === 3 ? '4621' : '4941',
    '2014-12-01',
    addDays(day, -60),
    addDays(day, -180),
  ])
  await writeFile(join(data, 'cro-companies.json'), JSON.stringify({ version: 1, asOf: day, rows }))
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
        ADMIN_PASSWORD: password,
        TEAM_ALERTS: 'false',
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
  let cookie
  async function signIn() {
    cookie = await api('/admin/login', { body: { password } })
    return cookie
  }
  await signIn()
  const auth = (path, options = {}) => api(path, { ...options, cookie })
  const sales = (body, status = 200) => auth(endpoint, { body, status })
  const inbox = async () => (await auth('/admin/enquiries')).enquiries
  const get = (path) => fetch(new URL(path, url))
  const account = async (id) => (await sales()).items.find((item) => item.id === id)
  const add = async (company = 'Test Cargo Limited') => {
    const { id, items } = await sales({ action: 'add', company, channel: 'Advisor' })
    return items.find((item) => item.id === id)
  }
  const act = (item, action, options = {}, status = 200) =>
    sales({ action, id: item.id, revision: item.revision, ...options }, status)
  async function save(item, changes, status = 200) {
    const res = await act(item, 'save', { changes: { ...item, ...changes } }, status)
    return res.items?.find((a) => a.id === item.id)
  }
  async function ready(company, contact = enquiry.email) {
    return save(await add(company), {
      stage: 'Ready',
      owner: 'Test adviser',
      next: 'Agree a time',
      due: day,
      permission: 'Requested call',
      proof: 'Asked for a call at the event',
      agreedOn: day,
      plan: 'Core',
      fee: 4000,
      contact,
    })
  }
  // Simulate a clock boundary without changing the host clock.
  async function restart(change) {
    await stop()
    if (change) {
      const db = new DatabaseSync(join(data, 'foldline.sqlite'))
      try {
        change(db)
      } finally {
        db.close()
      }
    }
    await start()
    await signIn()
  }
  return { api, auth, sales, inbox, get, account, add, act, save, ready, restart, day }
}

const call = (slot, invite) => ({ ...enquiry, slot, invite })
const work = {
  problem: 'Signed dockets queue for entry',
  impact: 'Overtime at month end',
  decision: 'Finance director signs',
  value: 108000,
  extras: 12000,
}

test('only signed-in staff can see or change sales, and logout ends access', async (t) => {
  const { api, auth, sales } = await fixture(t)
  const body = { action: 'generate', limit: 1 }
  await api(endpoint, { status: 401 })
  await api(endpoint, { body, status: 401 })
  await auth(endpoint, { method: 'PATCH', body, status: 405 })
  await auth(endpoint, { body, status: 403, headers: { origin: 'https://another.example' } })
  await auth(endpoint, { body, status: 403, headers: { 'sec-fetch-site': 'cross-site' } })
  await auth(endpoint, { body, status: 415, headers: { 'content-type': 'text/plain' } })
  assert.equal((await sales()).items.length, 0)
  await auth('/admin/logout', { body: {} })
  await sales(undefined, 401)
})

test('filters and a weekly rule reject invalid amounts and unknown counties before changing records', async (t) => {
  const { sales } = await fixture(t)
  for (const input of [
    { county: 'Missing County' },
    { sector: 1 },
    { limit: 0 },
    { limit: 101 },
    { limit: 0.5 },
    { limit: '25' },
  ]) {
    await sales({ action: 'generate', ...input }, 400)
    await sales({ action: 'schedule', enabled: true, ...input }, 400)
  }
  await sales({ action: 'schedule', enabled: 'true' }, 400)
  await sales({ action: 'unknown' }, 404)
  const s = await sales()
  assert.equal(s.rule.enabled, false)
  assert.deepEqual(s.items, [])
})

test('company discovery ranks, filters and deduplicates without creating calls or permission', async (t) => {
  const { sales, inbox, act, account } = await fixture(t)
  const filter = { action: 'generate', sector: 'Logistics', county: 'Cork', limit: 2 }
  const batch = await sales(filter)
  assert.equal(batch.ids.length, 2)
  assert.equal(batch.catalogue.total, 4)
  for (const a of batch.items) {
    assert.equal(a.sector, 'Logistics')
    assert.equal(a.county, 'Cork')
    assert.equal(a.stage, 'Research')
    assert.match(a.sourceUrl, /^https:/)
    assert.ok(a.score > 0 && a.reason)
    assert.equal(a.contact, '')
    assert.equal(a.permission, 'Unverified')
    assert.equal(a.enquiryId, null)
    await act(a, 'invite', {}, 400)
    await act(a, 'book', { slot: batch.slots[0], confirmed: true }, 400)
    assert.equal((await account(a.id)).revision, a.revision)
  }
  const second = await sales(filter)
  assert.equal(second.ids.length, 1)
  assert.equal(new Set(second.items.map((i) => i.key)).size, 3)
  assert.deepEqual((await sales(filter)).ids, [])
  assert.deepEqual(await inbox(), [])
})

test('scheduled generation catches up on restart once, respects filters, and can be disabled', async (t) => {
  const { sales, restart, day } = await fixture(t)
  const rule = { action: 'schedule', enabled: true, sector: 'Logistics', county: 'Cork', limit: 1 }
  const saved = await sales(rule)
  assert.equal(saved.rule.next, addDays(day, 7))
  assert.equal(saved.items.length, 0)
  const due = (db) => db.prepare("UPDATE sales_config SET rule=json_set(rule,'$.next',?) WHERE id=1").run(day)
  await restart(due)
  const after = await sales()
  assert.equal(after.rule.added, 1)
  assert.equal(after.rule.last, day)
  assert.equal(after.items.length, 1)
  assert.equal(after.items[0].county, 'Cork')
  await restart()
  assert.equal((await sales()).items.length, 1)
  await sales({ ...rule, enabled: false })
  await restart(due)
  assert.equal((await sales()).items.length, 1)
})

test('duplicate legal names, invalid details and stale updates cannot overwrite a team record', async (t) => {
  const { sales, save, add, account, day } = await fixture(t)
  const first = await add()
  await sales({ action: 'add', channel: 'Referral', company: 'TEST-CARGO Ltd.' }, 409)
  for (const patch of [
    { fee: -1 },
    { fee: 1000001 },
    { fee: '4000' },
    { fee: 1.75 },
    { value: 1e12 },
    { extras: -1 },
    { due: '2027-02-29' },
    { plan: 'Trial' },
    { plan: ['Core'] },
    { stage: 'Active' },
    { notes: 'a'.repeat(2401) },
    { contact: 'bad address' },
    { contact: enquiry.email },
    { agreedOn: addDays(day, 1) },
    { permission: 'Requested call', proof: 'ok', agreedOn: day },
    { stage: 'Ready', due: day, next: 'Send details' },
    { permission: 'Enquiry reply only' },
  ])
    await save(first, patch, 400)
  assert.deepEqual(await account(first.id), first)
  const next = await save(first, { owner: 'A', notes: 'For our team only' })
  await save(first, { owner: 'B' }, 409)
  assert.deepEqual(await account(first.id), next)
})

test('a permission change revokes an invitation and invalid submissions leave no partial bookings', async (t) => {
  const { sales, ready, act, save, account, api, inbox } = await fixture(t)
  const first = await ready()
  const { invite, slots } = await act(first, 'invite')
  const fresh = await save(await account(first.id), { proof: 'Agreed with the office manager' })
  assert.equal(fresh.inviteUntil, '')
  await api('/enquiries', { body: call(slots[0], invite), status: 410 })
  await api('/enquiries', { body: call(slots[0], 'invalid'), status: 400 })
  assert.deepEqual(await inbox(), [])
  assert.ok((await sales()).slots.includes(slots[0]))
  assert.deepEqual(await account(first.id), fresh)
})

test('reissued, revoked and expired booking references stop working immediately', async (t) => {
  const { ready, act, account, api, inbox, restart } = await fixture(t)
  const first = await ready()
  const issued = await act(first, 'invite')
  const slot = issued.slots[0]
  const second = await act(await account(first.id), 'invite')
  assert.notEqual(issued.invite, second.invite)
  await api('/enquiries', { body: call(slot, issued.invite), status: 410 })
  await act(await account(first.id), 'revoke')
  await api('/enquiries', { body: call(slot, second.invite), status: 410 })
  const third = await act(await account(first.id), 'invite')
  await restart((db) => db.prepare('UPDATE sales_accounts SET expiry=?').run(Date.now() - 10000))
  await api('/enquiries', { body: call(slot, third.invite), status: 410 })
  assert.deepEqual(await inbox(), [])
  assert.equal((await account(first.id)).inviteUntil, '')
})

test('a customer books once, can retry a lost receipt and can move or cancel via the private conversation', async (t) => {
  const { ready, act, account, api, inbox, sales, auth } = await fixture(t)
  const first = await ready()
  const { invite, slots } = await act(first, 'invite')
  assert.match(invite, /^[a-zA-Z0-9_-]{43}$/)
  assert.ok(!JSON.stringify(await sales()).includes(invite))
  const body = call(slots[0], invite)
  const headers = { 'Idempotency-Key': randomUUID() }
  const receipt = await api('/enquiries', { body, headers, status: 201 })
  assert.deepEqual(await api('/enquiries', { body, headers, status: 201 }), receipt)
  await api('/enquiries', { body: call(slots[1], invite), status: 410 })
  assert.equal((await inbox()).length, 1)
  assert.ok((await sales()).slots.includes(slots[1]))
  const booked = await account(first.id)
  assert.equal(booked.enquiryId, receipt.id)
  assert.equal(booked.stage, 'Booked')
  assert.equal(booked.slot, slots[0])
  assert.equal(booked.inviteUntil, '')
  const token = receipt.token
  const thread = await api('/client', { token })
  assert.ok(!JSON.stringify(thread).includes(first.proof))
  assert.ok(!JSON.stringify(thread).includes(invite))
  await api('/client/appointment', {
    method: 'PATCH',
    token,
    body: { currentSlot: slots[0], slot: slots[1] },
  })
  assert.equal((await account(first.id)).slot, slots[1])
  await api('/client/appointment', { method: 'PATCH', token, body: { currentSlot: slots[1], slot: null } })
  const cancelled = await account(first.id)
  assert.equal(cancelled.stage, 'Ready')
  assert.equal(cancelled.slot, null)
  assert.ok(cancelled.history.Booked)
  assert.equal((await sales()).items.length, 1)
  await auth('/admin/enquiries/' + receipt.id, { method: 'DELETE' })
  assert.equal((await sales()).items.length, 0)
})

test('invitations must be redeemed by the intended address for an actual call', async (t) => {
  const { ready, act, api, inbox, sales } = await fixture(t)
  const { invite, slots } = await act(await ready(), 'invite')
  for (const body of [
    { ...enquiry, invite },
    { ...call(slots[0], invite), email: 'other@example.com' },
    { ...call(slots[0], invite), consent: false },
    { ...call(slots[0], invite), phone: '' },
  ])
    await api('/enquiries', { body, status: [400, 422] })
  assert.deepEqual(await inbox(), [])
  assert.ok((await sales()).slots.includes(slots[0]))
  await api('/enquiries', { body: call(slots[0], invite), status: 201 })
  assert.equal((await inbox()).length, 1)
})

test('assisted booking requires the agreed time, a phone and confirmation, with no synthetic client message', async (t) => {
  const { ready, act, sales, inbox, save, account, auth } = await fixture(t)
  const accountA = await ready()
  const slot = (await sales()).slots[0]
  const booking = { slot, phone: enquiry.phone, name: enquiry.name, confirmed: true }
  for (const patch of [{ confirmed: false }, { slot: '' }, { phone: '123' }, { name: '' }]) {
    await act(accountA, 'book', { ...booking, ...patch }, 400)
  }
  assert.equal((await inbox()).length, 0)
  const after = await act(accountA, 'book', booking)
  assert.ok(!after.slots.includes(slot))
  const [booked] = after.items
  const [thread] = await inbox()
  assert.equal(booked.slot, slot)
  assert.equal(booked.stage, 'Booked')
  assert.equal(thread.messages[0].author, 'team')
  assert.equal(thread.id, booked.enquiryId)
  assert.equal(thread.email, enquiry.email)
  assert.equal(thread.service, 'Managed Core')
  await save(booked, { stage: 'Ready' }, [400, 409])
  await auth('/admin/enquiries/' + thread.id, { method: 'PATCH', body: { slot: null, currentSlot: slot } })
  const cleared = await account(accountA.id)
  assert.equal(cleared.stage, 'Ready')
  const rebook = await act(cleared, 'book', booking)
  assert.equal(rebook.items[0].stage, 'Booked')
  assert.equal(rebook.items[0].enquiryId, thread.id)
  assert.equal((await inbox()).length, 1)
})

test('two competing assisted bookings cannot reserve the same slot or leave an orphan enquiry', async (t) => {
  const { ready, act, sales, inbox } = await fixture(t)
  const a = await ready('Office One Ltd', 'one@example.com')
  const b = await ready('Office Two Ltd', 'two@example.com')
  const slot = (await sales()).slots[0]
  const info = { slot, name: enquiry.name, phone: enquiry.phone, confirmed: true }
  const responses = await Promise.all([a, b].map((item) => act(item, 'book', info, [200, 409])))
  assert.equal(responses.filter((r) => r.error).length, 1)
  assert.equal((await inbox()).length, 1)
  const items = (await sales()).items
  assert.deepEqual(items.map((i) => i.stage).sort(), ['Booked', 'Ready'])
  assert.equal(items.filter((i) => i.enquiryId).length, 1)
})

test('a written enquiry permits a reply only and can be linked to just one account', async (t) => {
  const { api, sales, act, add } = await fixture(t)
  const request = await api('/enquiries', { body: enquiry, status: 201 })
  const response = await sales({ action: 'incoming', enquiryId: request.id })
  const [item] = response.items
  assert.equal(item.channel, 'Inbound')
  assert.equal(item.plan, 'Core')
  assert.equal(item.fee, rates.Core)
  assert.equal(item.permission, 'Enquiry reply only')
  await act(item, 'invite', {}, 400)
  await act(item, 'book', { slot: response.slots[0], confirmed: true }, 400)
  await sales({ action: 'incoming', company: 'Another buyer Limited', enquiryId: request.id }, 409)
  assert.equal((await sales()).items.length, 1)
  await act(await add(), 'incoming', { enquiryId: request.id }, 409)
  assert.equal((await sales()).items.filter((i) => i.enquiryId).length, 1)
})

test('contact restriction revokes all existing invitations at that address and persists after deletion', async (t) => {
  const { ready, act, sales, account, api, inbox, add, save, restart, day } = await fixture(t)
  const a = await ready('Test Alpha Limited')
  const b = await ready('Test Beta Ltd', enquiry.email.toUpperCase())
  const issued = await act(a, 'invite')
  const second = await act(b, 'invite')
  const blocked = await act(await account(a.id), 'block')
  for (const row of blocked.items) {
    assert.equal(row.blocked, true)
    assert.equal(row.contact, '')
    assert.equal(row.inviteUntil, '')
    await act(row, 'invite', {}, 400)
    await act(row, 'delete')
  }
  await restart()
  for (const invite of [issued.invite, second.invite]) {
    await api('/enquiries', { body: call(issued.slots[0], invite), status: 410 })
  }
  assert.deepEqual(await inbox(), [])
  await sales({ action: 'add', company: 'Test Alpha Ltd.', channel: 'Advisor' }, 409)
  await save(
    await add('Third organisation Ltd'),
    { permission: 'Requested call', proof: 'Requested at event', agreedOn: day, contact: enquiry.email },
    400,
  )
  const response = await api('/enquiries', { body: enquiry, status: 201 })
  await sales({ action: 'incoming', enquiryId: response.id }, 409)
  assert.equal((await inbox()).length, 1)
  assert.equal((await sales()).items.length, 1)
})

test('a blocked company is skipped on future generated lists even after the record is removed', async (t) => {
  const { sales, act } = await fixture(t)
  const query = { action: 'generate', limit: 1, county: 'Cork' }
  const [a] = (await sales(query)).items
  const [blocked] = (await act(a, 'block')).items
  await act(blocked, 'delete')
  const [next] = (await sales(query)).items
  assert.notEqual(a.company, next.company)
  assert.equal(next.county, 'Cork')
})

test('qualification requires a real conversation, a financial case, an owner and a next step', async (t) => {
  const { ready, save, account } = await fixture(t)
  const a = await ready()
  await save(a, { stage: 'Held' }, 400)
  await save(a, { stage: 'Booked' }, 400)
  await save(a, { stage: 'Qualified', ...work }, 400)
  const held = await save(a, { stage: 'Held', confirmed: true })
  const qualified = { stage: 'Qualified', ...work }
  for (const bad of [
    { problem: '' },
    { decision: '' },
    { impact: '' },
    { owner: '' },
    { value: 107999 },
    { due: '' },
    { next: '' },
    { fee: 0 },
  ]) {
    await save(held, { ...qualified, ...bad }, 400)
  }
  await save(held, { ...work, stage: 'Proposal' }, 400)
  assert.deepEqual(await account(a.id), held)
  const passed = await save(held, qualified)
  assert.equal(passed.stage, 'Qualified')
  assert.ok(passed.history.Qualified)
  const explained = await save(passed, {
    value: 107999,
    notes: 'An additional audited saving is awaiting verification.',
  })
  assert.equal(explained.value, 107999)
})

async function proposal(f, company) {
  const first = await f.ready(company)
  const held = await f.save(first, { stage: 'Held', confirmed: true })
  const qualified = await f.save(held, { stage: 'Qualified', ...work })
  return f.save(qualified, { stage: 'Proposal' })
}
function contract(day) {
  return { stage: 'Signed', confirmed: true, reference: 'FC-002', start: day, end: addDays(day, 364) }
}

test('live ARR excludes one-off costs, proposals, future starts, expiries and early terminations', async (t) => {
  const f = await fixture(t)
  const { save, day, sales } = f
  const offer = await proposal(f)
  assert.equal(summary([offer], day).proposed, 4000)
  assert.equal(summary([offer], day).arr, 0)
  const terms = contract(addDays(day, 10))
  for (const bad of [
    { reference: '' },
    { reference: 'bad reference' },
    { confirmed: false },
    { end: day },
    { start: '' },
  ]) {
    await save(offer, { ...terms, ...bad }, 400)
  }
  const future = await save(offer, terms)
  assert.equal(summary([future], day).arr, 0)
  assert.equal(summary([future], day).committed, 4000)
  assert.equal(summary([future], future.start).arr, 48000)
  assert.equal(summary([future], future.end).renew, 1)
  assert.equal(summary([future], addDays(future.end, 1)).arr, 0)
  const active = await save(future, contract(day))
  const board = summary((await sales()).items, day)
  assert.equal(board.arr, 48000)
  assert.equal(board.live, 4000)
  assert.equal(board.active.Core, 1)
  await save(active, { stage: 'Lost', reasonLost: 'Budget cut' }, 400)
  await save(active, { stage: 'Ended' }, 400)
  const ended = await save(active, { stage: 'Ended', reasonLost: 'Business closed' })
  assert.equal(summary([ended], day).arr, 0)
  assert.equal(summary([ended], day).progress.Live, 1)
  await save(ended, contract(day), 400)
})

test('a contract reference is unique across companies and a withdrawn future start never enters ARR', async (t) => {
  const f = await fixture(t)
  const { day, save, account } = f
  const terms = contract(addDays(day, 30))
  const signed = await save(await proposal(f, 'Company One Ltd'), terms)
  const second = await proposal(f, 'Company Two Ltd')
  await save(second, { ...terms, reference: 'fc-002' }, 409)
  assert.equal((await account(second.id)).stage, 'Proposal')
  const lost = await save(signed, { stage: 'Lost', reasonLost: 'Customer withdrew before start' })
  assert.equal(lost.stage, 'Lost')
  assert.equal(summary([lost], terms.start).arr, 0)
  assert.equal(summary([lost], terms.start).progress.Live, 0)
})

test('the 38-company plan clears €3m exclusively from recurring fees', () => {
  const day = today()
  const accounts = Object.entries(mix).flatMap(([plan, n]) =>
    Array.from({ length: n }, () => ({
      plan,
      fee: rates[plan],
      extras: 10000,
      history: { Signed: day },
      ...contract(day),
    })),
  )
  assert.equal(accounts.length, 38)
  const board = summary(accounts, day)
  assert.deepEqual(board.active, mix)
  assert.equal(board.live, 262000)
  assert.equal(board.arr, 3144000)
  assert.equal(board.arr, target)
})

test('public pages, settings, the feed and unauthenticated sales requests never expose research or sales notes', async (t) => {
  const { ready, save, get, api } = await fixture(t)
  const marker = 'PrivateSalesFixtureMarker'
  await save(await ready(marker + ' Ltd'), { notes: marker + 'Note' })
  for (const path of [
    '/',
    '/managed',
    '/book',
    '/contact',
    '/admin',
    '/feed.xml',
    '/sitemap.xml',
    '/sources/companies.json',
  ]) {
    const response = await get(path)
    if (path === '/sources/companies.json') assert.equal(response.status, 404)
    assert.ok(!(await response.text()).includes(marker), path)
  }
  for (const data of [await api('/settings'), await api(endpoint, { status: 401 })]) {
    assert.ok(!JSON.stringify(data).includes(marker))
  }
})

test('picking a suggestion respects the source record and an outdated preview cannot re-add it', async (t) => {
  const { sales } = await fixture(t)
  const { preview } = await sales()
  const lead = preview[0]
  const pick = { action: 'pick', key: lead.key, company: 'Override', contact: 'ignored@example.com' }
  const picked = await sales(pick)
  assert.equal(picked.items[0].company, lead.company)
  assert.equal(picked.items[0].contact, '')
  assert.ok(!picked.preview.some((item) => item.key === lead.key))
  await sales(pick, 409)
  await sales({ action: 'pick', key: 'cro:999999' }, 409)
  assert.equal((await sales()).items.length, 1)
})
