import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const hour = 3600000
const lifetime = 12 * hour
const token = () => randomBytes(32).toString('base64url')
const digest = (value) => createHash('sha256').update(value).digest()
const publicRep = ({ id, name, email }) => ({ id, name, email })
const invalidCredentials = 'Check your email and password.'
const invalidLink = 'This setup link is invalid or has expired. Ask the owner for a new one.'
const validEmail = /^[a-z0-9_+'!$.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i
const credentials = { N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 * 1024 }

// Rep credentials have a separate cookie, session store and auth boundary from the owner.
// Sessions are memory-only. Restarting the process signs all reps out.
export function createReps({ db, check, write, limit, clientIP, origin, onRevoke }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sales_reps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      status TEXT NOT NULL CHECK(status IN ('pending','active','disabled')),
      version INTEGER NOT NULL DEFAULT 1,
      setupDigest BLOB UNIQUE, setupExpires INTEGER,
      salt BLOB, verifier BLOB, lastLogin TEXT NOT NULL DEFAULT '',
      CHECK (
        (status='pending' AND setupDigest IS NOT NULL AND setupExpires IS NOT NULL AND salt IS NULL AND verifier IS NULL)
        OR (status='active' AND setupDigest IS NULL AND setupExpires IS NULL AND salt IS NOT NULL AND verifier IS NOT NULL)
        OR (status='disabled' AND setupDigest IS NULL AND setupExpires IS NULL AND salt IS NULL AND verifier IS NULL)
      )
    ) STRICT;
  `)
  const sessions = new Map()
  const dummySalt = randomBytes(16)
  const dummyVerifier = randomBytes(32)
  let running = 0
  const get = db.prepare('SELECT id,name,email,status,version FROM sales_reps WHERE id=?')

  function list() {
    return db
      .prepare(
        'SELECT id,name,email,status,setupExpires,lastLogin FROM sales_reps ORDER BY name COLLATE NOCASE,id',
      )
      .all()
      .map(({ setupExpires, ...rep }) => ({
        ...rep,
        expiresAt: setupExpires ? new Date(setupExpires).toISOString() : '',
      }))
  }
  function manage(method, input) {
    if (method === 'GET') return { reps: list() }
    check(method === 'POST', 'Unsupported method.', 405)
    const { action, id } = input
    check(['create', 'reset', 'disable'].includes(action), 'Choose a team action.')
    const setup = action === 'disable' ? '' : token()
    const expires = Date.now() + 24 * hour
    write(() => {
      if (action === 'create') {
        const name = typeof input.name === 'string' ? input.name.trim() : ''
        const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : ''
        check(
          name && name.length <= 80 && !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(name),
          'Enter a name of up to 80 characters.',
        )
        check(
          email.length <= 254 && validEmail.test(email) && !email.includes('..'),
          'Enter a valid work email.',
        )
        check(
          !db.prepare('SELECT 1 FROM sales_reps WHERE email=?').get(email),
          'A salesperson already uses this email.',
          409,
        )
        db.prepare(
          "INSERT INTO sales_reps(name,email,status,setupDigest,setupExpires) VALUES(?,?,'pending',?,?)",
        ).run(name, email, digest(setup), expires)
      } else {
        check(Number.isSafeInteger(id) && get.get(id), 'Salesperson not found.', 404)
        db.prepare(
          'UPDATE sales_reps SET status=?,version=version+1,setupDigest=?,setupExpires=?,salt=NULL,verifier=NULL WHERE id=?',
        ).run(setup ? 'pending' : 'disabled', setup ? digest(setup) : null, setup ? expires : null, id)
        onRevoke?.(id)
      }
    })
    if (action !== 'create') {
      for (const [key, s] of sessions) if (s.id === id) sessions.delete(key)
    }
    return { reps: list(), ...(setup ? { token: setup } : {}) }
  }

  // Limit in-flight work to two ~128 MiB password derivations and leave the event loop free.
  async function passwordKey(password, salt) {
    check(running < 2, 'Sign-in is busy. Please try again in a moment.', 429)
    running++
    try {
      return await derive(password, salt, 32, credentials)
    } finally {
      running--
    }
  }
  function sessionKey(req) {
    const value = req.headers.cookie?.match(/(?:^|;\s*)foldline_rep=([\w-]{43})(?:;|$)/)?.[1]
    return value && digest(value).toString('hex')
  }
  function cookie(req, res, value = '') {
    const secure = origin
      ? origin.startsWith('https:')
      : req.headers['x-forwarded-proto'] === 'https' || req.headers.origin?.startsWith('https:')
    res.setHeader(
      'Set-Cookie',
      'foldline_rep=' +
        value +
        '; Path=/api/admin/rep; HttpOnly; SameSite=Lax; Max-Age=' +
        (value ? lifetime / 1000 : 0) +
        (secure ? '; Secure' : ''),
    )
  }
  function requireRep(req) {
    const key = sessionKey(req)
    const s = sessions.get(key)
    const rep = s && s.until > Date.now() && get.get(s.id)
    if (!rep || rep.status !== 'active' || rep.version !== s.version) {
      sessions.delete(key)
      check(false, 'Sign in to continue.', 401)
    }
    return publicRep(rep)
  }
  function signIn(req, res, rep) {
    const value = token()
    const now = Date.now()
    sessions.delete(sessionKey(req))
    for (const [key, s] of sessions) if (s.until <= now) sessions.delete(key)
    sessions.set(digest(value).toString('hex'), { id: rep.id, version: rep.version, until: now + lifetime })
    cookie(req, res, value)
    return { rep: publicRep(rep) }
  }
  async function auth(req, res, path, input) {
    if (path === '/api/admin/rep/session') {
      check(req.method === 'GET', 'Unsupported method.', 405)
      return { rep: requireRep(req) }
    }
    check(
      ['/api/admin/rep/logout', '/api/admin/rep/activate', '/api/admin/rep/login'].includes(path),
      'Unknown endpoint.',
      404,
    )
    check(req.method === 'POST', 'Unsupported method.', 405)
    if (path === '/api/admin/rep/logout') {
      sessions.delete(sessionKey(req))
      cookie(req, res)
      return { ok: true }
    }
    const { password } = input
    const strong = typeof password === 'string' && password.length <= 256 && [...password.trim()].length >= 15
    if (path === '/api/admin/rep/activate') {
      limit('rep-setup:' + clientIP(req), 20, hour / 4)
      check(strong, 'Use a passphrase of 15 to 256 characters.')
      check(typeof input.token === 'string' && /^[\w-]{43}$/.test(input.token), invalidLink, 410)
      const link = digest(input.token)
      const pending = db
        .prepare("SELECT id FROM sales_reps WHERE status='pending' AND setupDigest=? AND setupExpires>?")
        .get(link, Date.now())
      check(pending, invalidLink, 410)
      const salt = randomBytes(16)
      const key = await passwordKey(password, salt)
      const rep = write(() => {
        // Consume once after hashing. A simultaneous setup, suspension or reset invalidates this write.
        const result = db
          .prepare(
            `UPDATE sales_reps SET status='active',setupDigest=NULL,setupExpires=NULL,salt=?,verifier=?,lastLogin=?
          WHERE id=? AND status='pending' AND setupDigest=? AND setupExpires>?`,
          )
          .run(salt, key, new Date().toISOString(), pending.id, link, Date.now())
        check(result.changes === 1, invalidLink, 410)
        return get.get(pending.id)
      })
      return signIn(req, res, rep)
    }
    limit('rep-auth:' + clientIP(req), 20, hour / 4)
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : ''
    check(strong && email.length <= 254 && validEmail.test(email), invalidCredentials, 401)
    limit('rep-mail:' + digest(email).toString('hex'), 10, hour / 4)
    const row = db
      .prepare("SELECT id,salt,verifier,version FROM sales_reps WHERE email=? AND status='active'")
      .get(email)
    const key = await passwordKey(password, row?.salt || dummySalt)
    check(timingSafeEqual(key, row?.verifier || dummyVerifier) && row, invalidCredentials, 401)
    const rep = write(() => {
      const current = get.get(row.id)
      check(current?.status === 'active' && current.version === row.version, invalidCredentials, 401)
      db.prepare('UPDATE sales_reps SET lastLogin=? WHERE id=?').run(new Date().toISOString(), row.id)
      return current
    })
    return signIn(req, res, rep)
  }
  return { manage, auth, requireRep, list }
}
