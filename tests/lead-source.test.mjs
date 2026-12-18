import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { deflateRawSync, crc32 } from 'node:zlib'
import { catalogue, discover } from '../lead-source.mjs'
import { classify, countyFrom, selectCompany, prospect } from '../sources/cro.mjs'
import { parseRow, permittedURL, collect, unpack, download } from '../scripts/refresh-leads.mjs'

const asOf = '2026-12-18'
const row = {
  company_num: '999999999',
  company_name: 'SAMPLE DISTRIBUTION LIMITED',
  company_status_code: '1151',
  company_status: 'Normal ',
  company_type_code: '1153',
  comp_dissolved_date: '',
  company_reg_date: '2010-02-14',
  last_ar_date: '2026-09-10',
  last_accounts_date: '2025-12-31',
  nace_v2_code: '4941.0',
  princ_object_code: '',
  company_address_2: 'DUBLIN ROAD',
  company_address_3: 'COUNTY CORK',
  company_address_4: 'CORK, IRELAND',
}
test('active companies require a dated return, accounts, three years registered, LTD form and an industry match', () => {
  assert.deepEqual(selectCompany(row, asOf), [
    '999999999',
    'SAMPLE DISTRIBUTION LIMITED',
    'Cork',
    '4941',
    '2010-02-14',
    '2026-09-10',
    '2025-12-31',
  ])
  for (const edit of [
    { company_status_code: '1158' },
    { comp_dissolved_date: '2025-01-01' },
    { company_type_code: '1119' },
    { company_status: 'Dissolved' },
    { company_reg_date: '2025-01-16' },
    { last_ar_date: '2024-06-17' },
    { last_accounts_date: '2024-12-17' },
    { last_accounts_date: '2030-01-01' },
    { last_ar_date: '2026-02-29' },
    { company_name: '=SAMPLE LIMITED' },
    { company_name: 'TEST@EXAMPLE.COM LIMITED' },
    { company_name: 'SAMPLE T/A SHOP' },
    { company_address_3: '', company_address_4: '' },
    { nace_v2_code: '6201', princ_object_code: '60.24' },
  ]) {
    assert.equal(selectCompany({ ...row, ...edit }, asOf), null)
  }
})
test('modern classifications take precedence, legacy codes have a distinct mapping', () => {
  for (const [code, sector] of [
    ['4941', 'Logistics'],
    ['5210', 'Logistics'],
    ['63.12', 'Logistics'],
    ['4638', 'Wholesale'],
    ['51.31', 'Wholesale'],
    ['1039', 'Food production'],
    ['15.30', 'Food production'],
    ['4610', ''],
    ['70.12', ''],
    ['', ''],
  ])
    assert.equal(classify(code), sector)
  const legacy = selectCompany({ ...row, nace_v2_code: '', princ_object_code: '60.24' }, asOf)
  assert.equal(prospect(legacy, asOf).sector, 'Logistics')
})
test('county extraction favours the last explicit location over a street or district', () => {
  assert.equal(countyFrom(['DUBLIN ROAD', 'CORK, Ireland']), 'Cork')
  assert.equal(countyFrom(['Dublin Road', 'Kerry Business Park']), '')
  assert.equal(countyFrom(['County Westmeath']), 'Westmeath')
  assert.equal(countyFrom(['Dublin 6W']), 'Dublin')
})
test('registered company attributes influence a transparent score without contact details', () => {
  const item = prospect(selectCompany(row, asOf), asOf)
  assert.equal(item.score, 100)
  assert.equal(item.key, 'cro:999999999')
  assert.equal(prospect(selectCompany({ ...row, company_name: 'SAMPLE LIMITED' }, asOf), asOf).score, 80)
  assert.deepEqual(
    Object.keys(item).sort(),
    'asOf company county key reason score sector source sourceUrl'.split(' '),
  )
  assert.match(item.reason, /4941/)
  const url = new URL(item.sourceUrl)
  assert.equal(url.origin, 'https://opendata.cro.ie')
  assert.deepEqual(JSON.parse(url.searchParams.get('filters')), { company_num: 999999999 })
  assert.doesNotMatch(url.searchParams.get('fields'), /address|eircode|email/i)
  assert.doesNotMatch(JSON.stringify(item), /DUBLIN ROAD/)
})
test('CRO list supports account suppression, geographic filters, pagination by exclusions and score ordering', () => {
  const cat = catalogue()
  assert.ok(cat.total >= 1000)
  assert.match(cat.attribution, /Irish Public Sector Data/)
  assert.ok(cat.counties.includes('Cork') && cat.counties.includes('Dublin'))
  const first = discover()
  const excluded = new Set(first.map((r) => r.key))
  assert.equal(excluded.size, 25)
  const next = discover({ limit: 30 }, excluded)
  assert.equal(next.length, 30)
  assert.ok(next.every((r, i) => !excluded.has(r.key) && (i === 0 || next[i - 1].score >= r.score)))
  const filtered = discover({ sector: 'Wholesale', county: 'Dublin', limit: 5 })
  assert.equal(filtered.length, 5)
  assert.ok(filtered.every((r) => r.sector === 'Wholesale' && r.county === 'Dublin'))
  assert.deepEqual(discover({ county: 'unknown' }), [])
  assert.deepEqual(discover({ limit: -5 }), [])
  assert.equal(discover({ limit: 500 }).length, 100)
  first[0].company = 'changed'
  assert.notEqual(discover()[0].company, 'changed')
})
test('only approved CRO hosts and exact resource paths are accepted', () => {
  const resource =
    'https://nl-ams-1.linodeobjects.com/cro-bulk-store-public/dataset/resources/3fef41bc-b8f4-4b10-8434-ce51c29b1bba/companies.csv.zip'
  assert.ok(permittedURL(new URL(resource + '?temporary=signed')))
  for (const url of [
    'https://example.com',
    'http://127.0.0.1:8080',
    resource.replace('https', 'http'),
    resource.replace('https://', 'https://user@'),
    resource.replace('companies.csv.zip', 'another.csv.zip'),
  ]) {
    assert.equal(permittedURL(new URL(url)), false)
  }
})
test('quoted, embedded and unfinished CSV fields never shift company columns', () => {
  assert.deepEqual(parseRow('"Co., Ltd","one ""two""",,3,'), ['Co., Ltd', 'one "two"', '', '3', ''])
  assert.deepEqual(parseRow('1,"two\nmore",3'), ['1', 'two\nmore', '3'])
  assert.equal(parseRow('1,"unfinished'), null)
  assert.throws(() => parseRow('"malformed"x,3'))
})
function sampleZip(csv = Buffer.from('company_num,company_name\n')) {
  const packed = deflateRawSync(csv)
  const a = Buffer.alloc(43),
    b = Buffer.alloc(59),
    c = Buffer.alloc(22)
  const now = new Date()
  const date = ((now.getUTCFullYear() - 1980) << 9) + ((now.getUTCMonth() + 1) << 5) + now.getUTCDate()
  a.writeUInt32LE(0x04034b50, 0)
  a.writeUInt16LE(8, 8)
  a.writeUInt16LE(date, 12)
  a.writeUInt32LE(crc32(csv), 14)
  a.writeUInt32LE(packed.length, 18)
  a.writeUInt32LE(csv.length, 22)
  a.writeUInt16LE(13, 26)
  a.write('companies.csv', 30)
  b.writeUInt32LE(0x02014b50, 0)
  a.copy(b, 16, 14, 26)
  b.write('companies.csv', 46)
  c.writeUInt32LE(0x06054b50, 0)
  c.writeUInt16LE(1, 8)
  c.writeUInt16LE(1, 10)
  c.writeUInt32LE(43 + packed.length, 16)
  return Buffer.concat([a, packed, b, c])
}
test('corrupt archives, extra entries, oversized expansion and unexpected headers are rejected', async () => {
  const good = sampleZip()
  assert.equal(unpack(good).size, 25)
  await assert.rejects(collect(good), /column names/)
  for (const edit of [
    (z) => z.write('../escape.csv', 30),
    (z) => z.writeUInt16LE(2, z.length - 12),
    (z) => z.writeUInt32LE(4294967295, 22),
    (z) => z.writeUInt32LE(999, 14),
  ]) {
    const bad = Buffer.from(good)
    edit(bad)
    assert.throws(() => unpack(bad))
  }
  assert.throws(() => unpack(Buffer.from('not a zip file')))
})
test('the offline register contains only documented business columns and no duplicate company IDs', async () => {
  const data = JSON.parse(await readFile(new URL('../sources/companies.json', import.meta.url)))
  assert.deepEqual(data.fields, [
    'cro',
    'legalName',
    'county',
    'industryCode',
    'registered',
    'returnDate',
    'accountsDate',
  ])
  assert.equal(data.rows.length, new Set(data.rows.map((row) => row[0])).size)
  assert.ok(data.rows.every((row) => row.length === 7 && !row.join('').includes('@')))
  assert.match(data.archiveSHA256, /^[a-f0-9]{64}$/)
  assert.ok(data.recordCount >= 100000 && data.rows.length >= 1000)
})

test('automatic refresh honours the official redirect and refuses unexpected hosts, oversized or failed responses', async () => {
  let requests = 0
  const redirect =
    'https://nl-ams-1.linodeobjects.com/cro-bulk-store-public/dataset/resources/3fef41bc-b8f4-4b10-8434-ce51c29b1bba/companies.csv.zip?signature=test'
  const zip = sampleZip()
  const archive = await download(async (url, options) => {
    assert.equal(options.redirect, 'manual')
    requests++
    if (requests === 1) {
      assert.equal(url.hostname, 'opendata.cro.ie')
      return Response.redirect(redirect)
    }
    assert.equal(url.href, redirect)
    return new Response(zip)
  })
  assert.equal(requests, 2)
  assert.deepEqual(archive, zip)
  requests = 0
  await assert.rejects(
    download(async () => {
      requests++
      return Response.redirect('https://example.org')
    }),
    /download host/,
  )
  assert.equal(requests, 1)
  await assert.rejects(
    download(async () => new Response('error', { status: 503 })),
    /download failed/,
  )
  await assert.rejects(
    download(async () => new Response('large', { headers: { 'Content-Length': '90000000' } })),
    /size limit/,
  )
})
test('streamed import keeps unique corporate matches and discards all raw addresses', async () => {
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
  const fake = { ...row, last_ar_date: yesterday, last_accounts_date: yesterday }
  const keys = Object.keys(fake)
  const quote = (c) => '"' + String(c).replaceAll('"', '""') + '"'
  const examples = Array.from(
    { length: 1000 },
    (_, i) =>
      Object.values({ ...fake, company_num: String(500000 + i) })
        .map(quote)
        .join(',') + '\n',
  )
  const blanks = ','.repeat(keys.length - 1) + '\n'
  const csv = Buffer.from(keys.join(',') + '\n' + examples.join('') + examples[0] + blanks.repeat(99000))
  const data = await collect(sampleZip(csv))
  assert.equal(data.recordCount, 100001)
  assert.equal(data.rows.length, 1000)
  assert.doesNotMatch(JSON.stringify(data), /DUBLIN ROAD/)
  const corrupt = sampleZip(csv)
  corrupt.writeUInt32LE(1, 14)
  corrupt.writeUInt32LE(1, corrupt.length - 59 - 22 + 16)
  await assert.rejects(collect(corrupt), /corrupt/)
})
