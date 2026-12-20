// SQLite's online backup API includes committed WAL data. Protect snapshots as secrets. They include rep verifiers and hashed setup tokens.
import { backup, DatabaseSync } from 'node:sqlite'
import { createHash, randomBytes } from 'node:crypto'
import { constants, createReadStream } from 'node:fs'
import {
  chmod,
  copyFile,
  link,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  unlink,
  writeFile,
} from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

process.umask(0o077)
const root = resolve(fileURLToPath(new URL('../', import.meta.url)))
const data = resolve(process.env.DATA_DIR || join(root, 'data'))
const snapshots = resolve(process.env.BACKUP_DIR || join(root, 'backups'))
const filename = 'foldline.sqlite'
const [action = 'create', id, ...extra] = process.argv.slice(2)
function check(ok, label) {
  if (!ok) throw Error(label)
}
async function privateDir(dir, create = true) {
  if (create) await mkdir(dir, { recursive: true, mode: 0o700 })
  const stat = await lstat(dir)
  check(stat.isDirectory() && !(stat.mode & 0o077), 'A private directory with mode 0700 is required.')
  const actual = await realpath(dir)
  for (const name of ['dist', 'public']) {
    const web = join(root, name)
    check(actual !== web && !actual.startsWith(web + sep), 'Keep storage outside web directories.')
  }
  return actual
}
async function checksum(path) {
  const stat = await lstat(path)
  check(stat.isFile() && !(stat.mode & 0o077), 'Expected a private database file.')
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}
function inspect(path) {
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    check(db.prepare('PRAGMA integrity_check').get().integrity_check === 'ok', 'Integrity check failed.')
    check(!db.prepare('PRAGMA foreign_key_check').get(), 'Foreign key check failed.')
    const tables = new Set(
      db
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all()
        .map((row) => row.name),
    )
    for (const key of ['enquiries', 'messages', 'settings', 'blog_posts', 'blocked', 'receipts'])
      check(tables.has(key), 'Missing Foldline tables.')
  } finally {
    db.close()
  }
}
async function verify(folder) {
  await privateDir(folder, false)
  const dbfile = join(folder, filename)
  const digest = (await readFile(join(folder, 'SHA256'), 'utf8')).trim()
  check(/^[0-9a-f]{64}$/.test(digest) && (await checksum(dbfile)) === digest, 'Checksum mismatch.')
  check(
    (await readdir(folder)).every((name) => [filename, 'SHA256'].includes(name)),
    'Unexpected files in the snapshot.',
  )
  inspect(dbfile)
  return digest
}
async function main() {
  check(
    !extra.length &&
      ((action === 'create' && !id) ||
        (['verify', 'restore'].includes(action) && /^snapshot-[0-9TZ-]+-[a-zA-Z0-9]{6}$/.test(id))),
    'Usage: node scripts/backup.mjs create | verify SNAPSHOT_ID | restore SNAPSHOT_ID',
  )
  const base = await privateDir(snapshots, action === 'create')
  if (action === 'create') {
    const source = new DatabaseSync(join(data, filename), { readOnly: true })
    const dest = await mkdtemp(join(base, 'snapshot-' + new Date().toISOString().replace(/[:.]/g, '-') + '-'))
    const path = join(dest, filename)
    try {
      await backup(source, path)
    } finally {
      source.close()
    }
    await chmod(path, 0o600)
    const isolated = new DatabaseSync(path)
    try {
      // Only the copy is modified. Remove obsolete page content before archiving.
      isolated.exec('PRAGMA journal_mode=DELETE; VACUUM;')
    } finally {
      isolated.close()
    }
    await writeFile(join(dest, 'SHA256'), (await checksum(path)) + '\n', { flag: 'wx', mode: 0o600 })
    await verify(dest)
    console.log(dest.split(sep).pop())
    return
  }
  const folder = join(base, id)
  const digest = await verify(folder)
  if (action === 'restore') {
    check(process.env.DATA_DIR, 'Set DATA_DIR to a new, empty directory.')
    const target = await privateDir(data)
    check(!(await readdir(target)).length, 'Recovery needs an empty directory. Existing data was preserved.')
    const staging = join(target, '.recovery-' + randomBytes(12).toString('hex'))
    await copyFile(join(folder, filename), staging, constants.COPYFILE_EXCL)
    try {
      check((await checksum(staging)) === digest, 'Recovery copy failed verification.')
      inspect(staging)
      // Publish without ever overwriting an existing database or WAL.
      check((await readdir(target)).length === 1, 'Target changed. Stop the app and use a new directory.')
      await link(staging, join(target, filename))
    } finally {
      await unlink(staging)
    }
  }
  console.log(
    action === 'restore'
      ? 'Restored and verified in a fresh directory.'
      : 'Checksum, database and foreign keys verified.',
  )
}
await main().catch((error) => {
  console.error('Snapshot operation failed.', error.message)
  process.exitCode = 1
})
