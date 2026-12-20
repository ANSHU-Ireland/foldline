// Run from the production server with its actual environment. No outbound calls.
import { DatabaseSync } from 'node:sqlite'
import { existsSync, statSync } from 'node:fs'
import { resolve, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { catalogue } from '../lead-source.mjs'
import initial from '../settings.json' with { type: 'json' }

const root = fileURLToPath(new URL('../', import.meta.url))
const env = process.env
let issues = 0
function check(value, message) {
  console.log((value ? 'PASS   ' : 'CHECK  ') + message)
  if (!value) issues++
}

console.log('Foldline preflight • no data will be changed')
check(Number(process.versions.node.split('.')[0]) >= 24, 'Use Node 24 or newer.')
check(
  ['dist/index.html', 'render/render.js'].every((p) => existsSync(join(root, p))),
  'Build both halves of the site.',
)
check(env.NODE_ENV === 'production', 'Use production mode on the live server.')
const target = URL.parse(env.PUBLIC_ORIGIN || '')
check(
  target?.protocol === 'https:' &&
    [target.origin, target.origin + '/'].includes(env.PUBLIC_ORIGIN) &&
    target.hostname.includes('.') &&
    !/(^|\.)(localhost|example|invalid|test)$/.test(target.hostname),
  'Use the exact HTTPS origin of the business website.',
)
check(
  (env.SEARCH_INDEXING ?? 'true') === 'true',
  'Allow search indexing only on the final public domain. Use SEARCH_INDEXING=true at launch.',
)
const hops = Number(env.TRUST_PROXY_HOPS ?? 0)
check(
  Number.isSafeInteger(hops) && hops >= 0,
  'Use a valid count of trusted proxies. Verify the network configuration separately.',
)
check(
  env.ADMIN_PASSWORD?.trim().length >= 12 && env.ADMIN_PASSWORD.length <= 256,
  'Set a private, unique production admin password in the host secret store.',
)
const data = resolve(env.DATA_DIR || join(root, 'data'))
check(
  env.DATA_DIR && !data.startsWith(root) && data !== resolve(root),
  'Use a dedicated data directory outside the release. Verify disk persistence separately.',
)
if (existsSync(data)) {
  check((statSync(data).mode & 0o077) === 0, 'Restrict access to the data directory to the service account.')
}
let db
try {
  db = new DatabaseSync(join(data, 'foldline.sqlite'), { readOnly: true })
  const values = {
    ...initial,
    ...Object.fromEntries(
      db
        .prepare('SELECT key,value FROM settings')
        .all()
        .map((row) => [row.key, row.value]),
    ),
  }
  check(db.prepare('PRAGMA quick_check').get().quick_check === 'ok', 'SQLite integrity check.')
  check(
    [
      'enquiries',
      'messages',
      'receipts',
      'settings',
      'blocked',
      'blog_posts',
      'sales_accounts',
      'sales_blocklist',
      'sales_config',
      'sales_reps',
      'sales_activity',
    ].every((name) => db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name)),
    'Business, messaging, calendar and publishing tables exist.',
  )
  for (const [field, label] of Object.entries({
    legalName: 'Legal name',
    address: 'Business address',
    email: 'Monitored email',
    phone: 'Phone number',
  })) {
    check(values[field]?.trim(), 'Complete Website settings • ' + label)
  }
  check(
    ['reviewPrice', 'automationPrice', 'softwarePrice'].every((key) => /^[1-9]\d{0,6}$/.test(values[key])),
    'All three euro prices are set.',
  )
  console.log(
    'REVIEW Registration number, VAT status, operational capacity, fees and privacy notice need human verification.',
  )
} catch {
  check(false, 'Start the app once and check access to the database and settings.')
} finally {
  db?.close()
}
if (env.TEAM_ALERTS === 'true') {
  check(
    env.RESEND_API_KEY?.trim() &&
      [env.ALERT_TO, env.ALERT_FROM].every(
        (x) => x && /^[a-z0-9._+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(x),
      ),
    'Team alert settings present. Verify delivery separately.',
  )
} else {
  console.log('REVIEW Team alerts are disabled. Assign someone to monitor the inbox.')
}
try {
  const cat = catalogue()
  check(cat.total > 0, 'Irish company directory is available.')
  if (cat.stale) console.log('REVIEW Refresh the company directory before sourcing new leads.')
} catch {
  check(false, 'Refresh the missing or unreadable company directory.')
}
console.log(
  issues
    ? 'Configuration items to address • ' + issues
    : 'Local checks passed. Complete LAUNCH.md before accepting enquiries.',
)
process.exitCode = issues ? 1 : 0
