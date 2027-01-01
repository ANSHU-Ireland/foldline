import { build } from 'vite'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { routes, rss } from '../render/render.js'
import { articles } from '../src/articles.js'
const outDir = resolve(process.argv[2] || 'scratch/review')
if (existsSync(join(outDir, 'index.html'))) throw Error('Use an empty review directory')
const origin = new URL(process.argv[3]).origin
const { output } = await build({
  plugins: [
    {
      name: 'read-only-review',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/src/Contact.jsx'))
          return `import React from 'react'
import {desks} from './deskRules.js'
export default function Review({booking,search}){
const key=new URLSearchParams(search).get('demo')
return <section className="wrap section"><div className="label mono">Private review</div><h1>{booking?'Book a call':'Send a message'}</h1>{Object.hasOwn(desks,key)&&<p>{desks[key].message}</p>}<p>This review copy cannot accept bookings or personal information. The full app handles these on the company server.</p><a className="button black" href="/demo">Try the demos</a></section>}`
        if (id.endsWith('/src/Site.jsx'))
          return code.replace('<a href="/admin">Team sign in</a>', '<span>Private review</span>')
      },
    },
  ],
  build: { outDir, emptyOutDir: false, rollupOptions: { input: 'scripts/review.jsx' } },
})
const script = output.find((f) => f.type === 'chunk' && f.isEntry).fileName
const styles = output
  .filter((f) => f.fileName.endsWith('.css'))
  .map((f) => '<link rel="stylesheet" href="/' + f.fileName + '">')
  .join('')
const html = readFileSync('index.html', 'utf8')
  .replace('/src/main.jsx', '/' + script)
  .replace('</head>', styles + '<meta name="robots" content="noindex,nofollow"></head>')
for (const path of [...routes, ...articles.map((a) => '/blog/' + a.slug)]) {
  const dir = join(outDir, path)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), html)
}
writeFileSync(join(outDir, 'robots.txt'), 'User-agent: *\nDisallow: /\n')
writeFileSync(join(outDir, 'feed.xml'), rss(origin, articles))
