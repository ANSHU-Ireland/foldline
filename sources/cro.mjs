/** Company-only selection. Nothing from the raw register is sent to the browser. */
export const source = 'Companies Registration Office • Company Records'
export const sourceUrl = 'https://opendata.cro.ie/dataset/companies'
export const resource = '3fef41bc-b8f4-4b10-8434-ce51c29b1bba'
const publicFields =
  'company_num,company_name,company_status,nace_v2_code,princ_object_code,last_ar_date,last_accounts_date'
export const licence = 'https://creativecommons.org/licenses/by/4.0/'
export const attribution =
  'Contains Irish Public Sector Data licensed under a Creative Commons Attribution 4.0 International (CC BY 4.0) licence.'
export const sectors = ['Logistics', 'Wholesale', 'Food production']
export const counties = (
  'Carlow Cavan Clare Cork Donegal Dublin Galway Kerry Kildare Kilkenny Laois ' +
  'Leitrim Limerick Longford Louth Mayo Meath Monaghan Offaly Roscommon Sligo Tipperary ' +
  'Waterford Westmeath Wexford Wicklow'
).split(' ')

const countyPattern = new RegExp(
  '(?:^|[,\\s])(?:CO\\.?\\s*|COUNTY\\s+)?(' + counties.join('|') + ')(?:\\s+\\d{1,2}W?)?\\.?(?=\\s*(?:$|,))',
  'gi',
)
export function countyFrom(address) {
  // A registered office is only a geographic clue. Reject ambiguous street names such as Dublin Road.
  for (const line of address.slice().reverse()) {
    const matches = [...String(line || '').matchAll(countyPattern)]
    if (matches.length) return counties.find((c) => c.toLowerCase() === matches.at(-1)[1].toLowerCase())
  }
  return ''
}

export function classify(code) {
  // NACE revision 2 (four digits) or the historical principal object code (with a decimal point).
  if (/^(4941|5210|5224|5229|5320|60\.24|63\.(11|12|40)|64\.12)$/.test(code)) return sectors[0]
  if (/^(46[2-9]\d|51\.[2-9]\d)$/.test(code)) return sectors[1]
  if (/^(10\d\d|110\d|15\.\d\d)$/.test(code)) return sectors[2]
  return ''
}

export function dateOK(value) {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  )
}
function monthsBefore(date, months) {
  const d = new Date(date)
  const day = d.getUTCDate()
  d.setUTCMonth(d.getUTCMonth() - months, 1)
  const e = new Date(d)
  e.setUTCMonth(e.getUTCMonth() + 1, 0)
  d.setUTCDate(Math.min(day, e.getUTCDate()))
  return d.toISOString().slice(0, 10)
}

function validName(name) {
  // Only a legal LTD entity name, never a service address, director, applicant or email.
  return (
    typeof name === 'string' &&
    name.length <= 145 &&
    /^[\p{L}\p{N}][^<>@\x00-\x1f]*\b(?:LIMITED|TEORANTA)$/iu.test(name)
  )
}
const identifier = (id) => typeof id === 'string' && /^[1-9]\d{0,8}$/.test(id)

export function selectCompany(row, asOf) {
  if (
    row.company_status_code !== '1151' ||
    row.company_status.trim() !== 'Normal' ||
    row.company_type_code !== '1153' ||
    row.comp_dissolved_date ||
    !identifier(row.company_num)
  )
    return null
  const code = row.nace_v2_code.trim().replace(/\.0+$/, '') || row.princ_object_code.trim()
  if (!classify(code)) return null
  const name = row.company_name.trim().replace(/\s+/gu, ' ')
  const registered = row.company_reg_date
  const returned = row.last_ar_date
  const accounts = row.last_accounts_date
  if (
    !validName(name) ||
    ![registered, returned, accounts].every(dateOK) ||
    registered > monthsBefore(asOf, 36) ||
    returned < monthsBefore(asOf, 18) ||
    accounts < monthsBefore(asOf, 24) ||
    returned > asOf ||
    accounts > asOf ||
    registered > accounts ||
    registered > returned
  )
    return null
  const county = countyFrom([row.company_address_2, row.company_address_3, row.company_address_4])
  if (!county) return null
  return [row.company_num, name, county, code, registered, returned, accounts]
}

const words = [
  /\b(LOGISTICS?|TRANSPORT|CARGO|HAULAGE|DISTRIBUTION|FREIGHT|WAREHOUS\w*|COURIERS?|TRUCKING|SHIPPING|DELIVER\w*)\b/i,
  /\b(WHOLESAL\w*|DISTRIBUT\w*|MERCHANTS?|SUPPL\w*|IMPORT\w*|EXPORT\w*)\b/i,
  /\b(FOODS?|BAKER\w*|DAIR\w*|DRINKS?|MEATS?|FISH|SEAFOOD\w*|BREAD|BREW\w*|CHEESE|BEEF|BEVERAGES?|DISTILL\w*|POULTRY)\b/i,
]
export function prospect(item, asOf) {
  const [id, company, county, code, registered, returned, accounts] = item
  const sector = classify(code)
  if (
    !identifier(id) ||
    !validName(company) ||
    !sector ||
    !counties.includes(county) ||
    ![registered, returned, accounts].every(dateOK)
  )
    throw Error('Invalid company snapshot item.')
  const corroborated = words[sectors.indexOf(sector)].test(company)
  const score =
    50 +
    (corroborated ? 20 : 0) +
    (registered <= monthsBefore(asOf, 96) ? 10 : 0) +
    (returned >= monthsBefore(asOf, 12) ? 10 : 0) +
    (accounts >= monthsBefore(asOf, 18) ? 10 : 0)
  const label = code.includes('.') ? 'object' : 'NACE'
  const reason =
    'CRO ' +
    id +
    ' · ' +
    label +
    ' ' +
    code +
    (corroborated ? ' and name match' : '') +
    ' · registered ' +
    registered.slice(0, 4) +
    ' · return ' +
    returned.slice(0, 7) +
    ' · accounts to ' +
    accounts.slice(0, 7)
  const lookup = new URLSearchParams({
    resource_id: resource,
    filters: JSON.stringify({ company_num: Number(id) }),
    fields: publicFields,
  })
  const url = 'https://opendata.cro.ie/api/3/action/datastore_search?' + lookup
  return { key: 'cro:' + id, company, sector, county, source, sourceUrl: url, asOf, reason, score }
}
