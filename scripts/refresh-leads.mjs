/** Standalone CRO refresh. It never writes to the CRM, logs raw company data, or sends messages. */
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { crc32, createInflateRaw } from 'node:zlib'
import { attribution, dateOK, licence, resource, selectCompany, source, sourceUrl } from '../sources/cro.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const endpoint =
  'https://opendata.cro.ie/dataset/bf6f837d-0946-4c14-9a99-82cd6980c121/resource/' +
  resource +
  '/download/companies.csv.zip'
const maxBytes = 85_000_000
const maxUncompressed = 360_000_000
const required = [
  'company_num',
  'company_name',
  'company_type_code',
  'company_status_code',
  'company_status',
  'comp_dissolved_date',
  'company_reg_date',
  'company_address_2',
  'company_address_3',
  'company_address_4',
  'last_ar_date',
  'last_accounts_date',
  'nace_v2_code',
  'princ_object_code',
]
function check(pass, message = 'Unexpected archive format. Check the original CRO download.') {
  if (!pass) throw Error(message)
}

export function permittedURL(url) {
  return (
    url.protocol === 'https:' &&
    !url.username &&
    !url.password &&
    !url.port &&
    ((url.hostname === 'opendata.cro.ie' && url.pathname === new URL(endpoint).pathname) ||
      (url.hostname === 'nl-ams-1.linodeobjects.com' &&
        url.pathname === '/cro-bulk-store-public/dataset/resources/' + resource + '/companies.csv.zip'))
  )
}
export async function download(request = fetch) {
  let url = new URL(endpoint)
  const signal = AbortSignal.timeout(15 * 60 * 1000)
  for (let n = 0; n < 3; n++) {
    check(permittedURL(url), 'Unexpected download host or path. Verify the current CRO resource.')
    const response = await request(url, { redirect: 'manual', signal })
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel()
      url = new URL(response.headers.get('location'), url)
      continue
    }
    check(response.status === 200 && response.body, 'CRO download failed. Try again later.')
    check(Number(response.headers.get('content-length')) <= maxBytes, 'CRO archive exceeds size limit.')
    let bytes = 0
    const chunks = []
    for await (const chunk of response.body) {
      bytes += chunk.byteLength
      check(bytes <= maxBytes, 'CRO archive exceeds size limit.')
      chunks.push(chunk)
    }
    return Buffer.concat(chunks, bytes)
  }
  throw Error('Too many redirects for the CRO archive.')
}

// Read the single expected entry in memory, never extract filenames from the ZIP on disk.
// Refuse encryption, extra entries, ZIP64, data descriptors or ambiguous offsets.
export function unpack(zip) {
  const end = zip.length - 22
  check(
    zip.length > 100 &&
      zip.length <= maxBytes &&
      zip.readUInt32LE(0) === 0x04034b50 &&
      zip.readUInt16LE(6) === 0 &&
      zip.readUInt16LE(8) === 8 &&
      zip.readUInt16LE(26) === 13 &&
      zip.toString('utf8', 30, 43) === 'companies.csv' &&
      zip.readUInt32LE(end) === 0x06054b50 &&
      zip.readUInt16LE(end + 8) === 1 &&
      zip.readUInt16LE(end + 10) === 1,
  )
  const packed = zip.readUInt32LE(18)
  const size = zip.readUInt32LE(22)
  const crc = zip.readUInt32LE(14)
  const start = 43 + zip.readUInt16LE(28)
  const mid = start + packed
  check(
    size > 0 &&
      size <= maxUncompressed &&
      mid === zip.readUInt32LE(end + 16) &&
      mid + 59 <= end &&
      zip.readUInt32LE(mid) === 0x02014b50 &&
      zip.readUInt32LE(mid + 16) === crc &&
      zip.readUInt32LE(mid + 20) === packed &&
      zip.readUInt32LE(mid + 24) === size &&
      zip.toString('utf8', mid + 46, mid + 59) === 'companies.csv',
  )
  const day = zip.readUInt16LE(12)
  const asOf = [1980 + (day >> 9), (day >> 5) & 15, day & 31].map((x) => String(x).padStart(2, '0')).join('-')
  check(dateOK(asOf), 'Invalid CRO snapshot date.')
  return { bytes: zip.subarray(start, mid), crc, size, asOf }
}

// CSV permits embedded commas, escaped double quotes and quoted line breaks.
// A single unfinished record is bounded below, including all its continuations.
export function parseRow(line) {
  const cells = []
  let pos = 0
  while (pos <= line.length) {
    if (line[pos] !== '"') {
      const comma = line.indexOf(',', pos)
      if (comma === -1) {
        cells.push(line.slice(pos))
        break
      }
      cells.push(line.slice(pos, comma))
      pos = comma + 1
      continue
    }
    let val = ''
    pos++
    for (;;) {
      const quote = line.indexOf('"', pos)
      if (quote === -1) return null
      val += line.slice(pos, quote)
      pos = quote + 1
      if (line[pos] !== '"') break
      val += '"'
      pos++
    }
    check(pos === line.length || line[pos] === ',', 'Unexpected quoted CSV field.')
    cells.push(val)
    pos++
  }
  return cells
}

export async function collect(archive) {
  const { bytes, crc, size, asOf } = unpack(archive)
  const age = Date.now() - Date.parse(asOf)
  check(
    age >= -86400000 && age < 31 * 86400000,
    'The CRO archive is older than 31 days or dated in the future.',
  )
  let actualSize = 0,
    actualCrc = 0
  const unzip = createInflateRaw()
  unzip.on('data', (chunk) => {
    actualSize += chunk.length
    if (actualSize > size) unzip.destroy(Error('Expanded archive exceeds the expected length.'))
    actualCrc = crc32(chunk, actualCrc)
  })
  const stream = Readable.from([bytes]).pipe(unzip)
  const lines = createInterface({ input: stream, crlfDelay: Infinity })
  const rows = []
  let header,
    fields,
    continuation = '',
    recordCount = 0
  const seen = new Set()
  try {
    for await (const line of lines) {
      const text = continuation + line
      check(text.length <= 65536, 'CRO record exceeds size limit.')
      const cells = parseRow(text)
      if (!cells) {
        continuation = text + '\n'
        continue
      }
      continuation = ''
      if (!header) {
        header = cells.map((c) => c.replace(/^\uFEFF/, '').trim())
        check(
          required.every((key) => header.includes(key)) && new Set(header).size === header.length,
          'Unexpected CRO column names.',
        )
        fields = required.map((key) => [key, header.indexOf(key)])
        continue
      }
      if (!text.trim()) continue
      check(cells.length === header.length, 'Incorrect column count in the CRO archive.')
      recordCount++
      if (
        cells[header.indexOf('company_type_code')] !== '1153' ||
        cells[header.indexOf('company_status_code')] !== '1151'
      )
        continue
      const record = {}
      for (const [key, i] of fields) record[key] = cells[i]
      const entry = selectCompany(record, asOf)
      if (!entry || seen.has(entry[0])) continue
      seen.add(entry[0])
      rows.push(entry)
    }
  } finally {
    stream.destroy()
    lines.close()
  }
  check(!continuation && actualSize === size && actualCrc === crc, 'Incomplete or corrupt CRO archive.')
  check(
    recordCount >= 100000 && rows.length >= 1000,
    'Suspiciously short CRO register or shortlist. Existing data kept.',
  )
  rows.sort((a, b) => Number(a[0]) - Number(b[0]))
  return {
    version: 1,
    source,
    sourceUrl,
    resource,
    licence,
    attribution,
    asOf,
    recordCount,
    archiveSHA256: createHash('sha256').update(archive).digest('hex'),
    fields: ['cro', 'legalName', 'county', 'industryCode', 'registered', 'returnDate', 'accountsDate'],
    rows,
  }
}

async function run(args) {
  const bundle = args[0] === '--bundle'
  if (bundle) args.shift()
  check(
    !args.length || (args.length === 2 && args[0] === '--file'),
    'Usage: node scripts/refresh-leads.mjs [--bundle] [--file companies.csv.zip]',
  )
  const path = bundle
    ? join(root, 'sources/companies.json')
    : join(resolve(process.env.DATA_DIR || join(root, 'data')), 'cro-companies.json')
  let archive
  if (args.length) {
    const info = await stat(args[1])
    check(info.isFile() && info.size <= maxBytes)
    archive = await readFile(args[1])
  } else {
    archive = await download()
  }
  const next = await collect(archive)
  const json = JSON.stringify(next) + '\n'
  check(Buffer.byteLength(json) <= 12_000_000, 'Shortlist exceeds file size limit.')
  try {
    const previous = JSON.parse(await readFile(path, 'utf8'))
    check(previous.asOf <= next.asOf, 'Refusing to overwrite a newer CRO snapshot.')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  await mkdir(dirname(path), { recursive: true, mode: 0o700 })
  const temp = path + '.' + randomUUID() + '.tmp'
  await writeFile(temp, json, { flag: 'wx', mode: 0o600 })
  try {
    await rename(temp, path)
  } finally {
    await unlink(temp).catch(() => {})
  }
  console.log(
    'CRO snapshot %s. %d accounts selected from %d company records.',
    next.asOf,
    next.rows.length,
    next.recordCount,
  )
}

if (import.meta.main) {
  run(process.argv.slice(2)).catch((error) => {
    console.error('CRO refresh failed. Existing data retained.', error.message)
    process.exitCode = 1
  })
}
