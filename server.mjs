import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, createReadStream, statSync } from 'node:fs'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { today, addDays, availableSlots, appointmentLabel } from './appointments.mjs'
import { notifyTeam } from './alerts.mjs'
import { createReps } from './reps.mjs'
import { createSales } from './sales.mjs'
import { createBlog, BlogError } from './blog.mjs'
import { buyers } from './src/buyers.js'
import { articles } from './src/articles.js'
import { render, routes, rss, sitemap } from './render/render.js'
import { copyGroups, optionalCopy } from './src/content.js'
import initial from './settings.json' with { type: 'json' }

const copy = copyGroups.flatMap((group) => group[2])
const defaults = { ...initial, ...Object.fromEntries(copy.map(([name, , , , value]) => [name, value])) }
const root = dirname(fileURLToPath(import.meta.url))
const dist = join(root, 'dist')
const data = resolve(process.env.DATA_DIR || join(root, 'data'))
const publicUrl = process.env.PUBLIC_ORIGIN && new URL(process.env.PUBLIC_ORIGIN)
if (
  publicUrl &&
  (!['http:', 'https:'].includes(publicUrl.protocol) || publicUrl.href !== publicUrl.origin + '/')
) {
  throw Error('PUBLIC_ORIGIN must be a site origin without credentials or a path.')
}
const origin = publicUrl?.origin || null
// Only an explicitly configured production site can be indexed. Neither a Host
// header nor a preview URL should become Foldline's canonical address.
const indexable =
  process.env.NODE_ENV === 'production' &&
  publicUrl?.protocol === 'https:' &&
  (process.env.SEARCH_INDEXING ?? 'true') === 'true'
const robots = indexable
  ? [
      'User-agent: Googlebot',
      'User-agent: OAI-SearchBot',
      'User-agent: ChatGPT-User',
      'User-agent: *',
      'Disallow: /api/',
      'Disallow: /admin',
      'Disallow: /client',
      'Allow: /',
      '',
      // OpenAI's model-training crawler is distinct from ChatGPT Search.
      'User-agent: GPTBot',
      'Disallow: /',
      '',
      'Sitemap: ' + origin + '/sitemap.xml',
      '',
    ].join('\n')
  : 'User-agent: *\nDisallow: /\n'
if (
  process.env.NODE_ENV === 'production' &&
  (publicUrl?.protocol !== 'https:' || !process.env.ADMIN_PASSWORD?.trim() || !process.env.DATA_DIR)
) {
  throw Error('Production requires an HTTPS PUBLIC_ORIGIN, ADMIN_PASSWORD and persistent DATA_DIR.')
}
const proxyHops = Number(process.env.TRUST_PROXY_HOPS ?? 0)
if (!Number.isSafeInteger(proxyHops) || proxyHops < 0) throw Error('Invalid TRUST_PROXY_HOPS')
for (const path of [dist, join(root, 'public')]) {
  if (data === path || data.startsWith(path + sep)) throw Error('Set DATA_DIR outside public/ and dist/')
}
process.umask(0o077)
mkdirSync(data, { recursive: true, mode: 0o700 })

const secret = () => randomBytes(32).toString('base64url')
const digest = (value) => createHash('sha256').update(value).digest()
function passwordDigest() {
  let password = process.env.ADMIN_PASSWORD
  if (password === undefined) {
    const file = join(data, 'admin-password.txt')
    try {
      writeFileSync(file, secret() + '\n', { flag: 'wx', mode: 0o600 })
      console.log('Initial admin password saved in ' + file)
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
    }
    password = readFileSync(file, 'utf8').trim()
  }
  if (password.length < 12 || password.length > 256)
    throw Error('Use an admin password of 12 to 256 characters.')
  return digest(password)
}
const adminDigest = passwordDigest()
const db = new DatabaseSync(join(data, 'foldline.sqlite'))
db.exec(`
  PRAGMA busy_timeout=5000;
  PRAGMA journal_mode=WAL;
  PRAGMA foreign_keys=ON;
  CREATE TABLE IF NOT EXISTS enquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT, createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL,
    name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, company TEXT NOT NULL,
    service TEXT NOT NULL, budget TEXT NOT NULL, slot TEXT UNIQUE, status TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '', tokenHash BLOB NOT NULL UNIQUE, consentAt TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS receipts (
    keyHash BLOB PRIMARY KEY, salt TEXT NOT NULL, expires INTEGER NOT NULL,
    enquiryId INTEGER REFERENCES enquiries(id) ON DELETE SET NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS receiptsByExpiry ON receipts(expires);
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, enquiryId INTEGER NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
    author TEXT NOT NULL, body TEXT NOT NULL, createdAt TEXT NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS messageThreads ON messages(enquiryId,id);
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS blocked (day TEXT PRIMARY KEY) STRICT;
`)
// Preserve enquiries created before owner and follow-up tracking shipped.
const columns = db
  .prepare('PRAGMA table_info(enquiries)')
  .all()
  .map((row) => row.name)
for (const key of ['owner', 'followUp']) {
  if (!columns.includes(key)) db.exec(`ALTER TABLE enquiries ADD COLUMN ${key} TEXT NOT NULL DEFAULT ''`)
}

const blog = createBlog(db, articles)
function write(fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
function check(condition, message, status = 400) {
  if (!condition) throw new HttpError(status, message)
}
const now = () => new Date().toISOString()
const statuses = ['New', 'Contacted', 'In progress', 'Won', 'Closed']
const limits = {
  ...Object.fromEntries(copy.map(([name, , max]) => [name, max])),
  availability: 55,
  legalName: 160,
  registrationNumber: 50,
  vatNumber: 50,
  address: 350,
  phone: 32,
  email: 254,
  headline: 90,
  intro: 300,
  about: 1200,
  name: 100,
  company: 160,
  service: 120,
  budget: 100,
  message: 4000,
  body: 4000,
  notes: 8000,
  owner: 80,
  followUp: 10,
}
function field(key, value = '', required = false) {
  const max = key.endsWith('Price') ? 7 : limits[key]
  const label = key === 'body' ? 'message' : key.replace(/[A-Z]/g, (c) => ' ' + c.toLowerCase())
  check(typeof value === 'string', 'Invalid ' + label + '.')
  const s = value.trim()
  check(!required || s, 'Please enter a ' + label + '.')
  check(
    s.length <= max && !s.includes('\0'),
    'Please check the ' + label + ' (maximum ' + max + ' characters).',
  )
  if (key === 'email' && s) {
    // These values appear in mailto links. Exclude query strings and encoded headers.
    check(
      /^[a-z0-9_+'!$.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(s) && !s.includes('..'),
      'Enter a valid email address.',
    )
  }
  if (key === 'phone' && s)
    check(/^[+0-9(). -]+$/.test(s) && s.replace(/\D/g, '').length >= 7, 'Enter a valid phone number.')
  if (key.endsWith('Price'))
    check(/^[1-9]\d{0,6}$/.test(s), 'Enter a positive whole euro amount for the ' + label + '.')
  return s
}
function settings() {
  const result = { ...defaults }
  for (const { key, value } of db.prepare('SELECT * FROM settings').all()) {
    if (Object.hasOwn(result, key)) result[key] = value
  }
  return result
}
function saveSettings(changes) {
  const save = db.prepare('INSERT OR REPLACE INTO settings(key,value) VALUES (?,?)')
  for (const [key, value] of Object.entries(changes)) {
    check(Object.hasOwn(defaults, key), 'Unknown setting.')
    save.run(key, field(key, value, defaults[key] !== '' && !optionalCopy(key)))
  }
  return settings()
}

// All slot values use UTC. Local dates and business hours always refer to Ireland.
function blockedDates() {
  return db
    .prepare('SELECT day FROM blocked WHERE day >= ? ORDER BY day')
    .all(today())
    .map((row) => row.day)
}
function setBlocked(dates) {
  const start = today(),
    end = addDays(start, 365)
  check(
    Array.isArray(dates) &&
      dates.length <= 366 &&
      dates.every(
        (day) =>
          typeof day === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(day) &&
          day >= start &&
          day <= end &&
          Number.isFinite(Date.parse(day)) &&
          addDays(day, 0) === day,
      ),
    'Choose dates within the next 365 days.',
  )
  db.exec('DELETE FROM blocked')
  const insert = db.prepare('INSERT OR IGNORE INTO blocked(day) VALUES (?)')
  for (const date of dates) insert.run(date)
  return { blockedDates: blockedDates() }
}
function slots() {
  const start = today()
  const blocked = new Set(blockedDates())
  const booked = new Set(
    db
      .prepare('SELECT slot FROM enquiries WHERE slot >= ?')
      .all(start)
      .map((row) => row.slot),
  )
  return availableSlots(start, blocked, booked)
}
function validateSlot(slot) {
  if (slot === null || slot === undefined || slot === '') return null
  check(typeof slot === 'string' && Number.isFinite(Date.parse(slot)), 'Select a call time.')
  check(slots().includes(slot), 'That time is unavailable. Please choose another time.', 409)
  return slot
}

const readEnquiry = db.prepare('SELECT * FROM enquiries WHERE id=?')
const readMessages = db.prepare('SELECT id,author,body,createdAt FROM messages WHERE enquiryId=? ORDER BY id')
const addMessage = db.prepare('INSERT INTO messages(enquiryId,author,body,createdAt) VALUES (?,?,?,?)')
function thread(row, admin = false) {
  check(row, 'Enquiry not found.', 404)
  const { id, name, company, service, budget, status, slot, createdAt, updatedAt, email, phone, notes } = row
  return {
    id,
    name,
    company,
    service,
    budget,
    status,
    slot,
    createdAt,
    updatedAt,
    ...(admin ? { email, phone, notes, owner: row.owner, followUp: row.followUp } : { hasPhone: !!phone }),
    messages: readMessages.all(id),
  }
}
// A lost HTTP response must not create another enquiry. A random salt and
// the original request let the client recover its own receipt after a retry.
// Persist only the key digest and salt. Never persist a raw access token.
function submitEnquiry(input, requestKey) {
  if (requestKey === undefined) return { result: createEnquiry(input, secret()) }
  check(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestKey),
    'The submission reference is invalid. Reload the page and try again.',
  )
  const key = requestKey.toLowerCase()
  const keyHash = digest(key)
  db.prepare('DELETE FROM receipts WHERE expires <= ?').run(Date.now())
  const prior = db.prepare('SELECT * FROM receipts WHERE keyHash=?').get(keyHash)
  const salt = prior?.salt ?? secret()
  const fields = Object.keys(input)
    .sort()
    .map((k) => [k, input[k]])
  const token = createHmac('sha256', key).update(salt).update(JSON.stringify(fields)).digest('base64url')
  if (prior) {
    const row = prior.enquiryId && readEnquiry.get(prior.enquiryId)
    check(
      row && timingSafeEqual(row.tokenHash, digest(token)) && row.slot === (input.slot || null),
      'This enquiry has already been submitted and changed. Check your private conversation or contact the team.',
      409,
    )
    return { result: { id: row.id, slot: row.slot, token }, replayed: true }
  }
  const result = createEnquiry(input, token)
  db.prepare('INSERT INTO receipts (keyHash,salt,expires,enquiryId) VALUES (?,?,?,?)').run(
    keyHash,
    salt,
    Date.now() + 24 * hour,
    result.id,
  )
  return { result }
}
function createEnquiry(input, token, assisted = false) {
  check(assisted || input.consent === true, 'Please accept the privacy notice.')
  const name = field('name', input.name, true)
  const email = field('email', input.email, true)
  const message = field('message', input.message, true)
  const slot = validateSlot(input.slot)
  const at = now()
  const result = db
    .prepare(
      `INSERT INTO enquiries
    (createdAt,updatedAt,name,email,phone,company,service,budget,slot,status,tokenHash,consentAt)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      at,
      at,
      name,
      email,
      field('phone', input.phone, !!slot),
      field('company', input.company),
      field('service', input.service),
      field('budget', input.budget),
      slot,
      'New',
      digest(token),
      assisted ? '' : at,
    )
  const id = result.lastInsertRowid
  addMessage.run(id, assisted ? 'team' : 'client', message, at)
  const receipt = { id, token, slot }
  if (!assisted) sales.consume(input.invite, receipt)
  return receipt
}
function checkCurrentSlot(row, currentSlot) {
  check(
    currentSlot === row.slot,
    'This appointment has changed. Refresh the conversation to see the current time.',
    409,
  )
}
function changeAppointment(row, input) {
  check(
    Object.keys(input).length === 2 &&
      typeof input.currentSlot === 'string' &&
      (input.slot === null || (typeof input.slot === 'string' && input.slot.length > 0)),
    'Choose another time or cancel your call.',
  )
  checkCurrentSlot(row, input.currentSlot)
  check(
    row.phone && row.slot && Date.parse(row.slot) > Date.now(),
    'Only upcoming phone calls can be changed here. Please message the team.',
    409,
  )
  const slot = validateSlot(input.slot)
  const from = appointmentLabel(row.slot)
  const note = slot
    ? 'I moved my phone call from ' + from + ' to ' + appointmentLabel(slot)
    : 'I cancelled my phone call for ' + from
  db.prepare('UPDATE enquiries SET slot=? WHERE id=?').run(slot, row.id)
  sales.bookingChanged(row.id, slot)
  return reply(row, { body: note + ' (Irish time).' }, false)
}
function updateEnquiry(row, input) {
  check(
    Object.keys(input).every((k) =>
      ['slot', 'currentSlot', 'status', 'notes', 'owner', 'followUp'].includes(k),
    ),
    'Unknown field.',
  )
  const { status = row.status, notes = row.notes, slot = row.slot } = input
  check(statuses.includes(status), 'Choose a valid status.')
  const owner = field('owner', input.owner ?? row.owner)
  const next = field('followUp', input.followUp ?? row.followUp)
  check(
    !next ||
      (/^\d{4}-\d{2}-\d{2}$/.test(next) && Number.isFinite(Date.parse(next)) && addDays(next, 0) === next),
    'Choose a valid follow-up date.',
  )
  if (Object.hasOwn(input, 'currentSlot')) checkCurrentSlot(row, input.currentSlot)
  if (slot !== row.slot) validateSlot(slot)
  db.prepare(
    'UPDATE enquiries SET status=?, notes=?, slot=?, owner=?, followUp=?, updatedAt=? WHERE id=?',
  ).run(status, field('notes', notes), slot || null, owner, next, now(), row.id)
  if (row.slot !== (slot || null)) sales.bookingChanged(row.id, slot || null)
  return thread(readEnquiry.get(row.id), true)
}
function reply(row, input, admin) {
  const at = now()
  addMessage.run(row.id, admin ? 'team' : 'client', field('body', input.body, true), at)
  db.prepare('UPDATE enquiries SET updatedAt=? WHERE id=?').run(at, row.id)
  return thread(readEnquiry.get(row.id), admin)
}

const hour = 3600000
const sessions = new Map()
const requests = new Map()
setInterval(() => {
  for (const [id, until] of sessions) if (until <= Date.now()) sessions.delete(id)
  for (const [key, { until }] of requests) if (until <= Date.now()) requests.delete(key)
}, 60000).unref()

function clientIP(req) {
  const forwarded = req.headers['x-forwarded-for']
  if (proxyHops && forwarded) return forwarded.split(',').at(-proxyHops)?.trim() || req.socket.remoteAddress
  return req.socket.remoteAddress
}
function limit(key, maximum, window) {
  if (!requests.has(key) || requests.get(key).until <= Date.now()) {
    requests.set(key, { count: 0, until: Date.now() + window })
  }
  check(++requests.get(key).count <= maximum, 'Too many attempts. Please try again later.', 429)
}

function sessionId(req) {
  return req.headers.cookie?.match(/(?:^|;\s*)foldline_session=([\w-]{43})(?:;|$)/)?.[1]
}
function cookie(req, res, session = '') {
  const secure = origin
    ? origin.startsWith('https:')
    : req.headers['x-forwarded-proto'] === 'https' || req.headers.origin?.startsWith('https:')
  res.setHeader(
    'Set-Cookie',
    'foldline_session=' +
      session +
      '; Path=/api/admin; HttpOnly; SameSite=Lax; Max-Age=' +
      (session ? '43200' : '0') +
      (secure ? '; Secure' : ''),
  )
}

const reps = createReps({
  db,
  check,
  write,
  limit,
  clientIP,
  origin,
  onRevoke: (id) => sales.revokeAssigned(id),
})
const sales = createSales({ db, check, field, write, slots, createEnquiry, updateEnquiry, reps, settings })
const materials = new Map([
  ['Foldline-Field-Guide.pdf', 'application/pdf'],
  ['Foldline-Pitch.pdf', 'application/pdf'],
  ['Foldline-Pitch.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  ['COMPETITIVE-RESEARCH.md', 'text/markdown; charset=utf-8'],
  ['FREELANCE-SALES.md', 'text/markdown; charset=utf-8'],
])
function material(req, res, path) {
  // The host can serve both roles. Rep credentials are scoped to /rep only.
  if (!(sessions.get(sessionId(req)) > Date.now())) reps.requireRep(req)
  check(['GET', 'HEAD'].includes(req.method), 'Unsupported method.', 405)
  const name = path.slice('/api/admin/rep/materials/'.length)
  check(materials.has(name), 'Material unavailable.', 404)
  const file = join(root, name)
  const info = statSync(file, { throwIfNoEntry: false })
  check(info?.isFile(), 'Material unavailable.', 404)
  res.setHeader('Content-Type', materials.get(name))
  res.setHeader('Content-Disposition', 'attachment; filename="' + name + '"')
  res.setHeader('Content-Length', info.size)
  if (req.method === 'HEAD') return res.end()
  const fileStream = createReadStream(file)
  fileStream.on('error', () => res.destroy())
  res.on('close', () => fileStream.destroy())
  fileStream.pipe(res)
}
function adminApi(req, res, path, input) {
  const { method } = req
  if (path === '/api/admin/rep/sales') {
    const rep = reps.requireRep(req)
    if (method === 'POST') limit('rep-updates:' + rep.id, 120, hour / 4)
    return sales.handle(method, input, rep)
  }
  if (path.startsWith('/api/admin/rep/')) return reps.auth(req, res, path, input)
  if (path === '/api/admin/login' && method === 'POST') {
    const key = 'auth:' + clientIP(req)
    limit(key, 10, hour / 4)
    check(
      typeof input.password === 'string' && timingSafeEqual(digest(input.password), adminDigest),
      'Incorrect password.',
      401,
    )
    requests.delete(key)
    sessions.delete(sessionId(req))
    const id = secret()
    sessions.set(id, Date.now() + 12 * hour)
    cookie(req, res, id)
    return { ok: true }
  }
  if (path === '/api/admin/logout' && method === 'POST') {
    sessions.delete(sessionId(req))
    cookie(req, res)
    return { ok: true }
  }
  check(sessions.get(sessionId(req)) > Date.now(), 'Sign in to continue.', 401)
  if (path === '/api/admin/team') return reps.manage(method, input)
  if (path === '/api/admin/sales') return sales.handle(method, input)
  if (path === '/api/admin/blog') return blog.admin(method, path, input)
  if (path === '/api/admin/settings' && method === 'PATCH') return write(() => saveSettings(input))
  if (path === '/api/admin/availability') {
    if (method === 'GET') return { blockedDates: blockedDates() }
    if (method === 'PATCH') return write(() => setBlocked(input.blockedDates))
  }
  if (path === '/api/admin/enquiries' && method === 'GET') {
    const rows = db.prepare('SELECT * FROM enquiries ORDER BY updatedAt DESC, id DESC').all()
    return { enquiries: rows.map((row) => thread(row, true)) }
  }
  const route = path.match(/^\/api\/admin\/enquiries\/(\d{1,15})(?:\/(messages|token))?$/)
  if (!route) throw new HttpError(404, 'Unknown endpoint.')
  return write(() => {
    const id = Number(route[1])
    const row = readEnquiry.get(id)
    check(row, 'Enquiry not found.', 404)
    if (!route[2]) {
      if (method === 'PATCH') return updateEnquiry(row, input)
      if (method === 'DELETE') {
        db.prepare('DELETE FROM enquiries WHERE id=?').run(id)
        return { ok: true }
      }
    }
    if (route[2] === 'messages' && method === 'POST') return reply(row, input, true)
    if (route[2] === 'token' && method === 'POST') {
      const token = secret()
      db.prepare('UPDATE enquiries SET tokenHash=? WHERE id=?').run(digest(token), id)
      return { token }
    }
    throw new HttpError(405, 'Unsupported method.')
  })
}

async function body(req) {
  check(
    req.headers['content-type']?.split(';')[0].trim().toLowerCase() === 'application/json',
    'Send JSON.',
    415,
  )
  const chunks = []
  let length = 0
  for await (const chunk of req) {
    length += chunk.length
    check(length <= 65536, 'Request too large.', 413)
    chunks.push(chunk)
  }
  let result
  try {
    result = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new HttpError(400, 'Invalid JSON.')
  }
  check(result && typeof result === 'object' && !Array.isArray(result), 'Expected a JSON object.')
  return result
}
async function api(req, res, path) {
  const method = req.method
  if (method !== 'GET') {
    check(
      !req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin',
      'Cross-site request denied.',
      403,
    )
    check(!origin || !req.headers.origin || req.headers.origin === origin, 'Origin denied.', 403)
  }
  const input = method === 'POST' || method === 'PATCH' ? await body(req) : null
  if (path.startsWith('/api/admin/')) return adminApi(req, res, path, input)
  if (method === 'GET' && path === '/api/settings') return settings()
  if (method === 'GET' && path === '/api/slots') return { slots: slots() }
  if (method === 'POST' && path === '/api/enquiries') {
    limit('enquiry:' + clientIP(req), 20, hour)
    const { result, replayed } = write(() => submitEnquiry(input, req.headers['idempotency-key']))
    if (!replayed) void notifyTeam(result.slot ? 'booking' : 'enquiry', result.id)
    res.statusCode = 201
    return result
  }
  if (['/api/client', '/api/client/messages', '/api/client/appointment'].includes(path)) {
    const token = req.headers.authorization?.match(/^Bearer ([\w-]{43})$/)?.[1]
    const row = token && db.prepare('SELECT * FROM enquiries WHERE tokenHash=?').get(digest(token))
    check(row, 'This link is invalid or has been replaced.', 401)
    if (method === 'GET' && path === '/api/client') return thread(row)
    if (method === 'PATCH' && path === '/api/client/appointment') {
      limit('appointment:' + row.id, 12, hour)
      const result = write(() => changeAppointment(row, input))
      void notifyTeam(result.slot ? 'moved' : 'cancelled', row.id)
      return result
    }
    if (method === 'POST' && path === '/api/client/messages') {
      limit('reply:' + row.id, 60, hour)
      const result = write(() => reply(row, input, false))
      void notifyTeam('message', row.id)
      return result
    }
  }
  throw new HttpError(404, 'Unknown endpoint.')
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.json': 'application/json',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
  '.pdf': 'application/pdf',
}
function serve(req, res, path) {
  check(['GET', 'HEAD'].includes(req.method), 'Unsupported method.', 405)
  if (path === '/robots.txt') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    return res.end(robots)
  }
  if (path === '/feed.xml') {
    const host = req.headers.host || 'localhost'
    check(/^[a-zA-Z0-9.-]+(:[0-9]+)?$/.test(host), 'Invalid hostname.')
    const site =
      origin || (host.startsWith('127.') || host.startsWith('localhost') ? 'http://' : 'https://') + host
    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8')
    return res.end(rss(site, blog.published()))
  }
  if (path === '/sitemap.xml' && origin) {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8')
    return res.end(sitemap(origin, blog.published()))
  }
  // Serve crawlable public HTML using the same settings snapshot as the browser.
  const route = extname(path) === '' || path === '/index.html'
  const portal = /^\/(client|admin)(\/|$)/.test(path)
  if (route && !portal) {
    const search = new URL(req.url, 'http://localhost').search
    const clean = path === '/index.html' ? '/' : path.replace(/\/+$/, '') || '/'
    if (clean !== path && (routes.includes(clean) || /^\/blog\/[a-z0-9-]+$/.test(clean))) {
      res.writeHead(308, { Location: clean + search })
      return res.end()
    }
    const template = readFileSync(join(dist, 'index.html'), 'utf8')
    const related = /^\/(?:services|industries)\//.test(path) ? buyers[path.split('/')[2]]?.article : null
    const { html, status } = render(
      template,
      path,
      search,
      settings(),
      origin,
      related
        ? blog.published().filter((post) => post.slug === related)
        : path === '/' || path === '/blog' || path.startsWith('/blog/')
          ? blog.published()
          : [],
      indexable,
    )
    if (status !== 200) res.setHeader('X-Robots-Tag', 'noindex, nofollow')
    res.writeHead(status, { 'Content-Type': types['.html'], 'Content-Length': Buffer.byteLength(html) })
    return res.end(req.method === 'HEAD' ? undefined : html)
  }
  const file = route ? join(dist, 'index.html') : resolve(dist, '.' + path)
  check(file.startsWith(dist + sep) && !file.includes('\0'), 'Not found.', 404)
  const info = statSync(file, { throwIfNoEntry: false })
  check(info?.isFile(), route ? 'Build the site with npm run build first.' : 'Not found.', 404)
  if (portal) res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream')
  res.setHeader('Content-Length', info.size)
  if (path.startsWith('/assets/') && !route)
    res.setHeader('Cache-Control', 'public,max-age=31536000,immutable')
  if (/^\/(art\/[a-z0-9-]+\.webp|mark\.svg)$/.test(path))
    res.setHeader('Cache-Control', 'public,max-age=3600')
  if (req.method === 'HEAD') return res.end()
  const stream = createReadStream(file)
  stream.on('error', () => res.destroy())
  res.on('close', () => stream.destroy())
  stream.pipe(res)
}

const csp =
  "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'" +
  (origin ? "; frame-ancestors 'none'" : '')
const server = createServer({ requestTimeout: 30000, headersTimeout: 15000 }, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  if (!indexable) res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Security-Policy', csp)
  res.setHeader('Referrer-Policy', 'same-origin')
  if (origin?.startsWith('https://')) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000')
    res.setHeader('X-Frame-Options', 'DENY')
  }
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  try {
    let path
    try {
      path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    } catch {
      throw new HttpError(400, 'Invalid URL.')
    }
    if (!path.startsWith('/api/')) return serve(req, res, path)
    res.setHeader('X-Robots-Tag', 'noindex, nofollow')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    if (path.startsWith('/api/admin/rep/materials/')) return material(req, res, path)
    res.end(JSON.stringify(await api(req, res, path)))
  } catch (error) {
    const expected = error instanceof HttpError || error instanceof BlogError
    res.setHeader('X-Robots-Tag', 'noindex, nofollow')
    if (!expected) console.error(error.name, error.code || 'Unexpected request failure')
    res.writeHead(expected ? error.status : 500, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ error: expected ? error.message : 'Something went wrong. Please try again.' }))
  }
})
server.listen(Number(process.env.PORT ?? 3000), process.env.HOST || '0.0.0.0', () => {
  console.log('Foldline listening on port ' + server.address().port)
})
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close(() => db.close()))
