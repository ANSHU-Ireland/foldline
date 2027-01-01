import { build } from 'vite'
import { writeFileSync } from 'node:fs'
// Offline copy for reviewing the experience without a server or any external requests.
const { output } = await build({
  publicDir: false,
  plugins: [
    {
      name: 'offline-demo',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/src/Demo.jsx'))
          return code.replace(/history\.replaceState\(null, '', \w+\)/g, 'void 0')
        if (id.endsWith('/src/Desk.jsx')) return code.replace("location.origin + '/demo?'", "'/demo?'")
      },
    },
  ],
  build: {
    write: false,
    assetsInlineLimit: 1000000,
    cssCodeSplit: false,
    rollupOptions: { input: 'scripts/demo-preview.jsx', output: { format: 'iife' } },
  },
})
const css = output.find((f) => f.fileName.endsWith('.css')).source
const js = output.find((f) => f.type === 'chunk').code.replace(/<\/script/gi, '<\\/script')
writeFileSync(
  process.argv[2] || 'Foldline-Preview.html',
  `<!doctype html><html lang="en-IE"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:"><title>Foldline | Try a day in the office</title><style>${css}.site .ds-summary{top:0}dialog::backdrop{background:#0008}</style><div id="root"></div><script>${js}</script></html>`,
)
