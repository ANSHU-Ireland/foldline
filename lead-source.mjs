// Server-side only. Discovery works offline. A successful scheduled refresh is picked up on the next read.
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  attribution,
  counties,
  dateOK,
  licence,
  prospect,
  sectors,
  source,
  sourceUrl,
} from './sources/cro.mjs'

const bundled = fileURLToPath(new URL('./sources/companies.json', import.meta.url))
const override = join(
  process.env.DATA_DIR || fileURLToPath(new URL('./data', import.meta.url)),
  'cro-companies.json',
)
let cached

function current() {
  const selected = override && statSync(override, { throwIfNoEntry: false }) ? override : bundled
  const info = statSync(selected)
  const tag = [selected, info.ino, info.size, info.mtimeMs].join(':')
  if (cached?.tag !== tag) {
    if (!info.isFile() || info.size > 12_000_000) throw Error('Check the CRO snapshot file.')
    const { asOf, rows, version } = JSON.parse(readFileSync(selected, 'utf8'))
    if (version !== 1 || !dateOK(asOf) || !Array.isArray(rows) || !rows.length) {
      throw Error('Check the CRO snapshot format.')
    }
    const seen = new Set()
    const matches = rows
      .map((row) => prospect(row, asOf))
      .filter((item) => {
        if (seen.has(item.key)) return false
        seen.add(item.key)
        return true
      })
      .sort((a, b) => b.score - a.score || a.key.localeCompare(b.key))
    const areas = new Set(matches.map((item) => item.county))
    const categories = new Set(matches.map((item) => item.sector))
    cached = { tag, matches, asOf, areas, categories }
  }
  return cached
}

export function catalogue() {
  const { matches, asOf, areas, categories } = current()
  return {
    sectors: sectors.filter((s) => categories.has(s)),
    counties: counties.filter((c) => areas.has(c)),
    total: matches.length,
    asOf,
    source,
    sourceUrl,
    attribution,
    licence,
    stale: Date.now() - Date.parse(asOf) > 31 * 86400000,
  }
}

export function discover({ sector = '', county = '', limit = 25 } = {}, excluded = new Set()) {
  const size = Number(limit)
  if (!Number.isSafeInteger(size) || size < 1) return []
  const output = []
  for (const row of current().matches) {
    if ((sector && sector !== row.sector) || (county && county !== row.county) || excluded.has(row.key))
      continue
    output.push({ ...row })
    if (output.length >= Math.min(100, size)) break
  }
  return output
}
