// Offline release checks. Run after the build from any working directory.
// Scan an explicit release set only. No environment values, runtime data,
// repository metadata, links or external services are opened by this script.
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

const root = fileURLToPath(new URL('../', import.meta.url))
const groups = [
  '.github',
  'src',
  'scripts',
  'tests',
  'sources',
  'licenses',
  'visuals',
  'evidence',
  'render',
  'public',
  'dist',
]
const top =
  /^(?:[\w-]+\.(?:md|mjs)|(?:package(?:-lock)?|settings)\.json|index\.html|\.env\.example|\.gitignore|\.dockerignore|Dockerfile|(compose|render)\.yaml|Foldline[-\w. ]*\.(?:html|xlsx|pdf|pptx|png))$/
const privateName =
  /^(?:\.env(?:\..*)?|\.git|data|scratch|backups?|node_modules|admin-password\.txt|.*\.(?:sqlite.*|db(?:-.*)?|pem|key|p12|pfx|kdbx))$/i
const browserFile =
  /^(?:(?:public|dist)\/(?:mark\.svg|art\/[\w-]+\.webp)|dist\/(?:index\.html|assets\/[\w-]+\.(?:css|js|woff2?)))$/
const payload = new Map()
const problems = new Set()
const pathIssue = (path, why) => {
  // Avoid logging unknown file names, secrets, snippets or parser messages.
  const group = path.split('/')[0]
  problems.add(why + ' in ' + (groups.includes(group) ? group + '/' : 'release root'))
}

const signatures = [
  /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/,
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,
  /\b(?:github_pat_[A-Za-z0-9_]{45,}|gh[pousr]_[A-Za-z0-9]{30,}|npm_[A-Za-z0-9]{30,})/,
  /\b(?:re_[A-Za-z0-9_-]{20,}|[sr]k_live_[A-Za-z0-9]{16,}|sk-(?:proj-)?[A-Za-z0-9_-]{28,})/,
  /\b(?:AIza[\w-]{35}|xox[baprs]-[A-Za-z0-9-]{20,}|ya29\.[\w.-]{30,})/,
  /\bBearer\s+[-\w.~+/=]{28,}/i,
  /\/(?:client|book|admin\/rep)#(?:[\w-]+=)?[\w-]{43}\b/,
  /(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s/@:]+:[^\s/@]+@/i,
]
function scan(path, contents) {
  // The only nonempty secret-setting literal allowed in CI is the exact
  // disposable Compose validation string used by this workflow.
  if (path === '.github/workflows/verify.yml')
    contents = contents.replace(/^\s*ADMIN_PASSWORD:\x20"ci-config-validation-only"\s*$/m, '')
  if (path === 'tests/alerts.test.mjs') contents = contents.replace(/RESEND_API_KEY:\x20'fake-key'/, '')
  const setting =
    /\b(?:ADMIN_PASSWORD|RESEND_API_KEY|GITHUB_TOKEN|AWS_SECRET_ACCESS_KEY|[\w-]+_API_KEY|client_secret|access_token|private_key|_authToken)\b["']?\s*[:=]\s*(?:["'`][^"'\n`]{6,}["'`]|[A-Za-z\d_-]{16,}\s*$)/im
  if (setting.test(contents) || signatures.some((pattern) => pattern.test(contents)))
    pathIssue(path, 'Possible credential or private URL')
}

function inspect(path) {
  const name = path.split('/').at(-1)
  const published = /^(?:public|dist)\//.test(path)
  if (path !== '.env.example' && privateName.test(name)) {
    pathIssue(path, 'Private file or directory')
    return
  }
  const full = join(root, path)
  const stat = lstatSync(full)
  if (stat.isSymbolicLink() || (!stat.isDirectory() && !stat.isFile())) {
    pathIssue(path, 'Link or special file')
    return
  }
  if (process.platform !== 'win32' && stat.mode & 0o6002) pathIssue(path, 'Unsafe permissions')
  if (stat.isDirectory()) {
    for (const child of readdirSync(full)) {
      if (!published && path !== 'public' && path !== 'dist' && child === '__pycache__') continue
      inspect(path + '/' + child)
    }
    return
  }
  if (stat.nlink > 1 || stat.size > 32 * 1024 * 1024) {
    pathIssue(path, 'Hard link or oversized release file requiring review')
    return
  }
  if (published && !browserFile.test(path)) pathIssue(path, 'Unexpected public asset')
  // Only plaintext signatures in binary resources are checked. Files inside
  // archives, screenshots, encrypted or compressed payloads need separate review.
  const text = readFileSync(full, 'utf8')
  scan(path, text)
  payload.set(path, text)
}

function checkRelease() {
  for (const path of readdirSync(root)) if (groups.includes(path) || top.test(path)) inspect(path)
  const required = [
    'dist/index.html',
    'render/render.js',
    'public/mark.svg',
    'sources/companies.json',
    'server.mjs',
    'package.json',
    'package-lock.json',
    '.env.example',
    '.gitignore',
    '.dockerignore',
  ]
  if (required.some((path) => !payload.has(path))) throw Error()
  console.log(
    'Checked %d release files for plaintext credential patterns and unsafe file modes.',
    payload.size,
  )

  const template = new Map()
  for (const line of payload.get('.env.example').split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    const match = /^([A-Z][A-Z_0-9]*)=(.*)$/.exec(line)
    if (!match || template.has(match[1])) problems.add('Malformed or duplicate setting in .env.example')
    else template.set(match[1], match[2].trim())
  }
  const blank = ['ADMIN_PASSWORD', 'PUBLIC_ORIGIN', 'ALERT_TO', 'ALERT_FROM', 'RESEND_API_KEY']
  if (
    blank.some((key) => template.get(key) !== '') ||
    template.get('TEAM_ALERTS') !== 'false' ||
    [...template].some(([key, value]) => value && /PASSWORD|SECRET|TOKEN|API_KEY|PRIVATE_KEY/.test(key))
  )
    problems.add('Live values, missing slots or enabled alerts in .env.example')
  for (const [file, patterns] of [
    ['.gitignore', ['.env', '.env.*', 'data/', 'backups/', '*.sqlite*', '*.key', '*.pem']],
    ['.dockerignore', ['**', '**/.env*', '**/data', '**/backups', '**/*.sqlite*']],
  ]) {
    const lines = payload
      .get(file)
      .split(/\r?\n/)
      .map((s) => s.trim())
    if (patterns.some((p) => !lines.includes(p))) problems.add('Missing private exclusions in ' + file)
  }

  const pkg = JSON.parse(payload.get('package.json'))
  const lock = JSON.parse(payload.get('package-lock.json'))
  const manifest = lock.packages['']
  const entries = Object.entries(lock.packages).filter(([key]) => key)
  if (pkg.private !== true || lock.lockfileVersion !== 3 || manifest.name !== pkg.name || !entries.length)
    problems.add('Check private package and npm lock format')
  for (const kind of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    if (
      !isDeepStrictEqual(pkg[kind], manifest[kind]) ||
      Object.keys(pkg[kind] || {}).some((name) => !Object.hasOwn(lock.packages, 'node_modules/' + name))
    )
      problems.add('Manifest and direct dependency lock disagree')
  }
  for (const [path, dep] of entries) {
    const name = path.split('node_modules/').at(-1)
    const expected =
      'https://registry.npmjs.org/' + name + '/-/' + name.split('/').at(-1) + '-' + dep.version + '.tgz'
    if (
      !/^node_modules\//.test(path) ||
      !/^(?:@[\w.-]+\/)?[\w.-]+$/.test(name) ||
      !/^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(dep.version) ||
      dep.resolved !== expected ||
      !/^sha512-[A-Za-z0-9+/]{86}==$/.test(dep.integrity)
    )
      problems.add('Missing SHA-512 integrity or unexpected npm dependency source')
  }
  console.log(
    'Checked %d pinned npm records for canonical registry URLs and SHA-512 metadata.',
    entries.length,
  )

  const cro = JSON.parse(payload.get('sources/companies.json'))
  const columns = ['cro', 'legalName', 'county', 'industryCode', 'registered', 'returnDate', 'accountsDate']
  if (
    !isDeepStrictEqual(cro.fields, columns) ||
    !cro.rows.length ||
    cro.rows.some(
      (row) => row.length !== columns.length || typeof row[1] !== 'string' || row.join('').includes('@'),
    )
  )
    problems.add('Unexpected company fields in the offline snapshot')
  const browser = [...payload].filter(([p]) => /^(?:public|dist)\//.test(p))
  if (!browser.some(([p]) => /^dist\/assets\/.+\.js$/.test(p)))
    problems.add('Build the browser bundle before scanning')
  for (const [path, text] of browser) {
    if (
      /companies\.json|admin-password\.txt|foldline\.sqlite|ADMIN_PASSWORD|RESEND_API_KEY|sales_blocklist|sales_accounts|tokenHash/.test(
        text,
      ) ||
      cro.rows.some((row) => text.includes(row[1]))
    )
      pathIssue(path, 'Server-only material in browser assets')
  }
  console.log(
    'Compared %d browser files with %d company names and private server markers.',
    browser.length,
    cro.rows.length,
  )
}

try {
  checkRelease()
} catch {
  problems.add('Missing build or release input, unreadable file or invalid data format')
}
if (problems.size) {
  for (const message of problems) console.error('CHECK  ' + message)
  process.exitCode = 1
} else console.log('PASS   Offline release checks passed. Run npm ci, npm audit and API tests separately.')
