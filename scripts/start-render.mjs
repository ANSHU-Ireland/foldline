// The platform provides a stable URL before a custom domain is verified.
// Never derive a trusted origin from incoming headers.
import { statSync } from 'node:fs'
import { resolve } from 'node:path'
const env = process.env
if (!env.PUBLIC_ORIGIN) {
  const provided = URL.parse(env.RENDER_EXTERNAL_URL || '')
  if (
    !provided ||
    !/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(provided.origin) ||
    provided.href !== provided.origin + '/' ||
    env.SEARCH_INDEXING !== 'false'
  ) {
    throw Error('Provide a verified PUBLIC_ORIGIN or a non-indexed Render staging URL.')
  }
  env.PUBLIC_ORIGIN = provided.origin
}
if (
  env.NODE_ENV !== 'production' ||
  resolve(env.DATA_DIR || '.') !== '/var/data/live' ||
  resolve(env.BACKUP_DIR || '.') !== '/var/data/snapshots' ||
  statSync('/var/data').dev === statSync('/var').dev
) {
  throw Error('Check the persistent disk mount at /var/data before starting Foldline.')
}
await import('../server.mjs')
