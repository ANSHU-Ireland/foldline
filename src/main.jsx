import React, { lazy, Suspense } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { PublicSite } from './Site'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './styles.css'
import './features.css'
import './studio.css'

const root = document.getElementById('root')
const path = location.pathname.replace(/\/+$/, '') || '/'
if (/^\/(admin|client)(\/|$)/.test(path)) {
  const Portal = lazy(() => import('./Portal').then((m) => ({ default: m.Portal })))
  createRoot(root).render(
    <Suspense fallback={<p>Loading…</p>}>
      <Portal />
    </Suspense>,
  )
} else {
  const settings = JSON.parse(decodeURIComponent(root.dataset.settings))
  hydrateRoot(root, <PublicSite path={path} search={location.search} settings={settings} />)
}
