import { randomBytes, createHash } from 'node:crypto'
import { today, addDays } from './appointments.mjs'
import { stages, channels, rates, threshold, permissions } from './src/sales-plan.js'
import { catalogue, discover } from './lead-source.mjs'

const hash = (s) => createHash('sha256').update(s).digest('hex')
const normal = (s) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\blimited\b/g, 'ltd')
    .replace(/[^\p{L}\p{N}]+/gu, '')
const dayMS = 86400000
const empty = {
  stage: 'Research',
  plan: '',
  fee: 0,
  extras: 0,
  value: 0,
  owner: '',
  due: '',
  next: '',
  notes: '',
  reference: '',
  start: '',
  end: '',
  permission: 'Unverified',
  proof: '',
  agreedOn: '',
  blocked: false,
  channel: 'Research',
  reasonLost: '',
  problem: '',
  decision: '',
  impact: '',
  contact: '',
}
export function createSales({ db, check, field, write, slots, createEnquiry, updateEnquiry }) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS sales_accounts(
 id INTEGER PRIMARY KEY AUTOINCREMENT, identity TEXT UNIQUE NOT NULL, company TEXT NOT NULL, lookup TEXT UNIQUE NOT NULL,
 facts TEXT NOT NULL, details TEXT NOT NULL, revision INTEGER NOT NULL, updated TEXT NOT NULL,
 enquiryId INTEGER UNIQUE REFERENCES enquiries(id) ON DELETE CASCADE,
 invite TEXT UNIQUE, expiry INTEGER
 ) STRICT;
 CREATE TABLE IF NOT EXISTS sales_blocklist(digest TEXT PRIMARY KEY, created TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS sales_config(id INTEGER PRIMARY KEY CHECK(id=1),rule TEXT NOT NULL) STRICT;
 CREATE UNIQUE INDEX IF NOT EXISTS sales_contracts ON sales_accounts(lower(trim(json_extract(details,'$.reference'))))
 WHERE length(trim(json_extract(details,'$.reference')))>0;
 `)
  const row = (id) => db.prepare('SELECT * FROM sales_accounts WHERE id=?').get(id)
  const flatten = (r) => ({
    id: r.id,
    company: r.company,
    ...JSON.parse(r.facts),
    ...JSON.parse(r.details),
    revision: r.revision,
    updated: r.updated,
    enquiryId: r.enquiryId,
    slot: r.slot || null,
    hasPhone: !!r.hasPhone,
    inviteUntil: r.expiry > Date.now() ? new Date(r.expiry).toISOString() : '',
  })
  const rules = () =>
    JSON.parse(
      db.prepare('SELECT rule FROM sales_config WHERE id=1').get()?.rule ||
        '{"enabled":false,"sector":"","county":"","limit":38}',
    )
  const saveRule = (r) => db.prepare('INSERT OR REPLACE INTO sales_config VALUES(1,?)').run(JSON.stringify(r))
  const getAll = () =>
    db
      .prepare(
        'SELECT a.*,e.slot,length(e.phone)>0 AS hasPhone FROM sales_accounts a LEFT JOIN enquiries e ON e.id=a.enquiryId ORDER BY a.updated DESC,a.id DESC',
      )
      .all()
      .map(flatten)
  const isBlocked = (key) => !!db.prepare('SELECT 1 FROM sales_blocklist WHERE digest=?').get(hash(key))
  const byName = (company) => db.prepare('SELECT id FROM sales_accounts WHERE lookup=?').get(normal(company))
  const text = (x, max = 200, required = false) => {
    check(
      typeof x === 'string' &&
        !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x) &&
        x.trim().length <= max &&
        (!required || x.trim()),
      'Check the text fields and required information.',
    )
    return x.trim()
  }
  function date(v) {
    check(
      typeof v === 'string' &&
        (!v || (/^20\d\d-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && addDays(v, 0) === v)),
      'Choose a valid date.',
    )
    return v
  }
  function amount(v, max = 1000000000) {
    check(Number.isSafeInteger(v) && v >= 0 && v <= max, 'Enter whole euro amounts within the allowed range.')
    return v
  }
  function add(facts, channel) {
    const name = text(facts.company, 220, true),
      key = facts.key || 'manual:' + normal(name)
    check(normal(name).length > 1, 'Enter a business name.')
    if (isBlocked(key) || isBlocked('name:' + normal(name)) || byName(name)) return
    const details = {
      ...empty,
      due: today(),
      channel,
      history: { Research: today() },
      next: 'Check the business and find a relevant introduction',
    }
    const result = db
      .prepare(
        'INSERT OR IGNORE INTO sales_accounts (identity,company,lookup,facts,details,revision,updated) VALUES (?,?,?,?,?,1,?)',
      )
      .run(key, name, normal(name), JSON.stringify(facts), JSON.stringify(details), new Date().toISOString())
    return result.changes ? Number(result.lastInsertRowid) : undefined
  }
  function filters(input) {
    const cat = catalogue()
    const { sector = '', county = '', limit = 25 } = input
    check(
      (sector === '' || cat.sectors.includes(sector)) && (county === '' || cat.counties.includes(county)),
      'Choose a county and sector from the directory.',
    )
    check(
      Number.isSafeInteger(limit) && limit >= 1 && limit <= 100,
      'Choose between 1 and 100 organisations.',
    )
    return { sector, county, limit }
  }
  function generate(input) {
    const f = filters(input),
      ids = []
    const seen = new Set(
      db
        .prepare('SELECT identity FROM sales_accounts')
        .all()
        .map((r) => r.identity),
    )
    for (let batch = 0; batch < 12 && ids.length < f.limit; batch++) {
      const leads = discover({ ...f, limit: f.limit - ids.length }, seen)
      if (!leads.length) break
      for (const a of leads) {
        if (seen.has(a.key)) continue
        seen.add(a.key)
        const id = add(a, 'Research')
        if (id) ids.push(id)
        if (ids.length === f.limit) break
      }
    }
    return ids
  }
  function runDue() {
    const rule = rules()
    if (!rule.enabled || rule.next > today()) return
    const ids = generate(rule)
    saveRule({ ...rule, last: today(), added: ids.length, next: addDays(today(), 7) })
  }
  function tick() {
    try {
      if (rules().enabled) write(runDue)
    } catch {
      console.warn('Check the weekly lead source and filters in Sales.')
    }
  }
  const timer = setInterval(tick, 3600000)
  timer.unref()
  tick()
  function save(r, d, extra = {}) {
    const keep = extra.keep === true
    const ref = d.reference.trim().toLowerCase()
    if (ref)
      check(
        !db
          .prepare(
            "SELECT 1 FROM sales_accounts WHERE lower(trim(json_extract(details,'$.reference')))=? AND id<>?",
          )
          .get(ref, r.id),
        'A contract with this reference already exists.',
        409,
      )
    db.prepare(
      'UPDATE sales_accounts SET details=?, revision=revision+1, updated=?, enquiryId=?,invite=?,expiry=? WHERE id=?',
    ).run(
      JSON.stringify(d),
      new Date().toISOString(),
      extra.enquiryId ?? r.enquiryId,
      keep ? r.invite : extra.invite || null,
      keep ? r.expiry : extra.expiry || null,
      r.id,
    )
  }
  function move(d, stage) {
    d.stage = stage
    d.history[stage] ??= today()
  }
  function bookingChanged(id, slot) {
    const r = db.prepare('SELECT * FROM sales_accounts WHERE enquiryId=?').get(id)
    if (!r) return
    const d = JSON.parse(r.details)
    if (['Booked', 'Ready', 'Research'].includes(d.stage)) {
      if (slot) move(d, 'Booked')
      else d.stage = d.permission === permissions[0] ? 'Research' : 'Ready'
      d.next = slot ? 'Prepare for the call' : 'Check whether a new time was requested'
      d.due = slot ? slot.slice(0, 10) : ''
    }
    save(r, d)
  }
  function permit(d) {
    check(
      !d.blocked &&
        d.permission !== permissions[0] &&
        d.proof.length >= 5 &&
        d.agreedOn &&
        d.agreedOn <= today(),
      'Record the customer’s request or permission and its date first.',
    )
    check(
      !d.contact || !isBlocked('mail:' + d.contact.toLowerCase()),
      'This address is on the do-not-contact list.',
    )
  }
  function linkTo(r, d, id) {
    const e = db.prepare('SELECT id,email,slot,createdAt,service FROM enquiries WHERE id=?').get(id)
    check(
      e && !r.enquiryId && !db.prepare('SELECT 1 FROM sales_accounts WHERE enquiryId=?').get(id),
      'Check whether this enquiry has already been linked.',
      409,
    )
    check(
      !d.blocked && !isBlocked('mail:' + e.email.toLowerCase()),
      'Keep this request in the service inbox. Sales contact is restricted.',
      409,
    )
    if (d.permission === permissions[0]) {
      d.permission = 'Requested call'
      d.proof = 'Customer request in enquiry #' + id + ' • reply only within its scope'
      d.agreedOn = today(new Date(e.createdAt))
      if (!e.slot) d.permission = 'Enquiry reply only'
    }
    if (!d.plan && e.service.startsWith('Managed ') && Object.hasOwn(rates, e.service.slice(8))) {
      d.plan = e.service.slice(8)
      d.fee = rates[d.plan]
    }
    if (['Research', 'Ready', 'Booked'].includes(d.stage)) {
      move(d, e.slot ? 'Booked' : 'Ready')
      d.due = e.slot ? e.slot.slice(0, 10) : today()
      d.next = e.slot ? 'Prepare for the call' : 'Reply to the enquiry'
    }
    save(r, d, { enquiryId: id })
  }
  function consume(token, result) {
    if (!token) return
    check(typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token), 'Invalid booking reference.')
    const r = db
      .prepare('SELECT * FROM sales_accounts WHERE invite=? AND expiry>?')
      .get(hash(token), Date.now())
    check(
      r && !r.enquiryId,
      'This invitation is no longer available. Open the main booking page for a new request.',
      410,
    )
    const d = JSON.parse(r.details)
    permit(d)
    const e = db.prepare('SELECT email FROM enquiries WHERE id=?').get(result.id)
    check(
      result.slot && d.contact && d.contact === e.email.toLowerCase(),
      'Use the invited email and confirm a call time, or start a separate booking.',
      422,
    )
    linkTo(r, d, result.id)
  }
  function change(r, d, i) {
    const { stage, plan, channel, permission } = i
    check(typeof plan === 'string', 'Choose a valid service.')
    check(
      stages.includes(stage) &&
        channels.includes(channel) &&
        (!plan ? plan === '' : Object.hasOwn(rates, plan)),
      'Choose a valid stage, source and service.',
    )
    check(
      permissions.includes(permission) ||
        (permission === 'Enquiry reply only' && permission === d.permission),
      'Check how the contact was agreed.',
    )
    const ending = ['Ended', 'Lost'].includes(stage)
    const x = {
      ...d,
      stage,
      plan,
      channel,
      permission,
      fee: amount(i.fee, 1000000),
      value: amount(i.value),
      extras: amount(i.extras),
      owner: text(i.owner, 80),
      due: date(i.due),
      next: text(i.next, 240),
      notes: text(i.notes, 2400),
      proof: text(i.proof, 300),
      agreedOn: date(i.agreedOn),
      reasonLost: text(i.reasonLost, 300),
      problem: text(i.problem, 500),
      decision: text(i.decision, 250),
      impact: text(i.impact, 500),
      contact: field('email', i.contact).toLowerCase(),
      reference: text(i.reference, 100),
      start: date(i.start),
      end: date(i.end),
    }
    check(!x.agreedOn || x.agreedOn <= today(), 'The permission date cannot be in the future.')
    check(!x.contact || !isBlocked('mail:' + x.contact), 'This contact has opted out.')
    if (permission !== permissions[0] && !x.blocked) permit(x)
    else check(!x.contact, 'Clear the contact email without permission.')
    if (!x.blocked && !ending && stage !== 'Research') permit(x)
    if (stage === 'Ready' && x.permission === permissions[0])
      check(false, 'Record a request before moving to Ready.')
    if (d.blocked) check(ending || stage === d.stage, 'Sales activity is blocked for this account.')
    if (d.stage === 'Booked')
      check(!['Research', 'Ready'].includes(stage), 'Manage or cancel the appointment from the diary first.')
    if (stage === 'Booked') check(d.stage === 'Booked', 'Book an agreed appointment using the diary.')
    if (stage === 'Held' && stage !== d.stage)
      check(i.confirmed === true, 'Confirm the conversation took place.')
    const signed = stage === 'Signed'
    if (['Qualified', 'Proposal', 'Signed'].includes(stage)) {
      check(d.history.Held, 'Log a completed discovery conversation first.')
      check(
        x.problem && x.decision && x.impact && x.value > 0 && x.owner,
        'Record the problem, impact, annual value, decision process and owner.',
      )
      check(x.plan && x.fee, 'Choose a monthly service and enter its fee.')
      check(
        x.value >= threshold(x) || x.notes.length >= 25,
        'The business case falls below the guide. Record a considered exception in the notes or suggest a smaller project.',
      )
    }
    if (stage === 'Proposal') check(d.history.Qualified, 'Qualify the opportunity before proposing terms.')
    if (signed) {
      check(
        d.history.Proposal && x.reference && x.start && x.end && x.start <= x.end,
        'Record the proposal, contract reference and service dates first.',
      )
      check(
        /^[A-Za-z0-9._/-]+$/.test(x.reference),
        'Use letters, numbers, dots, slashes or hyphens for the contract reference.',
      )
      check(i.confirmed === true, 'Confirm the recurring contract has been signed.')
    }
    if (d.history.Signed)
      check(
        ['Signed', 'Ended'].includes(stage) || (stage === 'Lost' && d.start > today()),
        'End the signed agreement to remove it from active revenue.',
      )
    if (stage === 'Ended')
      check(
        d.history.Signed && d.start <= today() && d.stage === 'Signed',
        'Only a started contract can be ended.',
      )
    if (ending) {
      check(x.reasonLost, 'Record why the opportunity or agreement ended.')
      x.due = ''
      x.next = ''
    }
    if (stage === 'Ended')
      Object.assign(x, {
        reference: d.reference,
        start: d.start,
        end: d.end < today() ? d.end : today(),
        fee: d.fee,
        plan: d.plan,
      })
    if (stage === 'Research' && !x.blocked)
      check(!r.enquiryId, 'An enquiry is already connected. Manage the follow-up from the inbox.')
    if (!ending && stage !== d.stage && ['Lost', 'Ended'].includes(d.stage))
      check(false, 'Closed records cannot be reopened.')
    if (['Lost', 'Ended'].includes(d.stage)) check(false, 'This account is closed.')
    if (!signed && stage !== 'Ended') Object.assign(x, { reference: '', start: '', end: '' })
    if (stage !== 'Research' && stage !== 'Booked' && !ending && !signed)
      check(x.due && x.next, 'Set a dated next step.')
    move(x, stage)
    save(r, x, {
      keep:
        stage === 'Ready' &&
        permission === d.permission &&
        x.proof === d.proof &&
        x.agreedOn === d.agreedOn &&
        x.contact === d.contact,
    })
  }
  function preview() {
    const seen = new Set(
      db
        .prepare('SELECT identity FROM sales_accounts')
        .all()
        .map((row) => row.identity),
    )
    const list = discover({ limit: 100 }, seen).filter(
      (x) => !isBlocked(x.key) && !isBlocked('name:' + normal(x.company)) && !byName(x.company),
    )
    const picks = []
    for (const sector of catalogue().sectors) {
      const next = discover({ limit: 20, sector }, seen).find(
        (x) => !isBlocked(x.key) && !isBlocked('name:' + normal(x.company)) && !byName(x.company),
      )
      if (next) picks.push(next)
    }
    return [...new Map([...picks, ...list].map((a) => [a.key, a])).values()].slice(0, 6)
  }
  function action(i) {
    if (i.action === 'pick') {
      const item = preview().find((x) => x.key === i.key)
      check(item, 'Refresh the list to see new companies.', 409)
      const id = add(item, 'Research')
      check(id, 'Already listed or blocked.', 409)
      return { id }
    }
    const { action, id } = i
    if (action === 'generate') return { ids: generate(i) }
    if (action === 'schedule') {
      check(typeof i.enabled === 'boolean', 'Choose whether to run weekly.')
      saveRule({ ...filters(i), enabled: i.enabled, next: addDays(today(), 7) })
      return {}
    }
    if (action === 'add') {
      const company = text(i.company, 160, true)
      check(channels.includes(i.channel), 'Choose the source.')
      const id = add(
        {
          company,
          sector: text(i.sector || '', 70),
          county: text(i.county || '', 50),
          source: 'Team entry',
          asOf: today(),
        },
        i.channel,
      )
      check(id, 'Business already present or contact restricted. Check your accounts.', 409)
      return { id }
    }
    if (action === 'incoming' && !id) {
      const e =
        Number.isSafeInteger(i.enquiryId) &&
        db.prepare('SELECT company FROM enquiries WHERE id=?').get(i.enquiryId)
      check(e, 'Choose a valid enquiry.')
      const company = text(i.company || e.company, 160, true)
      const key = add({ company, source: 'Website enquiry', asOf: today() }, 'Inbound')
      check(
        key,
        'Already present or restricted. Link the enquiry to an existing account if appropriate.',
        409,
      )
      const r = row(key)
      linkTo(r, JSON.parse(r.details), i.enquiryId)
      return { id: key }
    }
    const r = Number.isSafeInteger(id) && row(id)
    check(r, 'Account not found.', 404)
    check(i.revision === r.revision, 'This account has changed. Refresh and check it before saving.', 409)
    const d = JSON.parse(r.details)
    if (action === 'delete') {
      db.prepare('DELETE FROM sales_accounts WHERE id=?').run(id)
      return {}
    }
    if (action === 'block') {
      const keys = [r.identity, 'name:' + r.lookup]
      const mail = r.enquiryId && db.prepare('SELECT email FROM enquiries WHERE id=?').get(r.enquiryId)?.email
      for (const address of [d.contact, mail]) if (address) keys.push('mail:' + address.toLowerCase())
      for (const k of keys)
        db.prepare('INSERT OR IGNORE INTO sales_blocklist VALUES(?,?)').run(hash(k), today())
      for (const item of db
        .prepare('SELECT a.*,e.email FROM sales_accounts a LEFT JOIN enquiries e ON a.enquiryId=e.id')
        .all()) {
        const current = JSON.parse(item.details)
        if (
          item.id === id ||
          [current.contact, item.email].some((mail) => mail && keys.includes('mail:' + mail.toLowerCase()))
        ) {
          Object.assign(current, {
            blocked: true,
            contact: '',
            proof: '',
            permission: permissions[0],
            agreedOn: '',
            next: '',
            due: '',
          })
          save(item, current)
        }
      }
      return { id }
    }
    if (action === 'save') change(r, d, i.changes || {})
    else if (action === 'incoming') {
      check(
        ['Research', 'Ready'].includes(d.stage) && Number.isSafeInteger(i.enquiryId),
        'Link a valid open enquiry before qualification.',
      )
      linkTo(r, d, i.enquiryId)
    } else if (action === 'revoke') save(r, d)
    else if (action === 'invite' || action === 'book') {
      permit(d)
      check(
        d.stage === 'Ready' && d.permission !== 'Enquiry reply only',
        'Record an explicit request for a call and save as Ready.',
      )
      if (action === 'invite') {
        check(d.contact, 'Save the agreed work email for this invitation first.')
        check(!r.enquiryId, 'Use the existing conversation to agree a time.')
        const invite = randomBytes(32).toString('base64url')
        save(r, d, { invite: hash(invite), expiry: Date.now() + 14 * dayMS })
        return { id, invite }
      }
      check(
        i.confirmed === true && typeof i.slot === 'string' && i.slot,
        'Confirm the customer agreed this time.',
      )
      if (r.enquiryId) {
        const e = db.prepare('SELECT * FROM enquiries WHERE id=?').get(r.enquiryId)
        check(e.phone && !e.slot, 'Check the phone and current booking in the inbox.', 409)
        updateEnquiry(e, { currentSlot: null, slot: i.slot })
      } else {
        check(d.contact, 'Save an agreed contact email for the booking first.')
        const input = {
          name: i.name,
          email: d.contact,
          company: r.company,
          phone: i.phone,
          slot: i.slot,
          service: d.plan ? 'Managed ' + d.plan : 'Managed service',
          message: 'Call agreed directly with the team. Appointment entered by Foldline.',
        }
        const made = createEnquiry(input, randomBytes(32).toString('base64url'), true)
        linkTo(r, d, made.id)
      }
    } else check(false, 'Choose a sales action.')
    return { id }
  }
  return {
    consume,
    bookingChanged,
    handle(method, i) {
      check(method === 'GET' || method === 'POST', 'Unsupported method.', 405)
      const result = method === 'POST' ? write(() => action(i)) : {}
      let cat, suggestions
      try {
        cat = catalogue()
        suggestions = preview()
      } catch {
        cat = {
          sectors: [],
          counties: [],
          source: 'Directory temporarily unavailable',
          total: 0,
          unavailable: true,
        }
        suggestions = []
      }
      return {
        ...result,
        items: getAll(),
        preview: suggestions,
        catalogue: cat,
        rule: rules(),
        day: today(),
        slots: slots(),
      }
    },
  }
}
