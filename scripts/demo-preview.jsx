import React from 'react'
import { createRoot } from 'react-dom/client'
import { Demo } from '../src/Demo.jsx'
import { desks } from '../src/deskRules.js'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '../src/styles.css'
import '../src/features.css'
import '../src/studio.css'
import '../src/desk.css'

function preview(e) {
  const link = e.target.closest('a')
  if (!link || !link.getAttribute('href')?.startsWith('/')) return
  e.preventDefault()
  const url = new URL(link.getAttribute('href'), 'https://example.test')
  if (url.pathname === '/demo') {
    document.querySelector('.ds-mode button:last-child').click()
    document.querySelector('.ds-mode').scrollIntoView()
    return
  }
  const kind = url.searchParams.get('demo')
  const modal = document.querySelector('dialog')
  modal.querySelector('h2').textContent = url.pathname === '/book' ? 'Book a free call' : 'Send a message'
  modal.querySelector('p').textContent = Object.hasOwn(desks, kind)
    ? desks[kind].message
    : url.searchParams.get('service')
  modal.showModal()
}
createRoot(document.getElementById('root')).render(
  <main className="site" onClick={preview}>
    <div
      className="wrap"
      style={{
        paddingTop: 22,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <strong style={{ fontSize: 28, letterSpacing: '-.06em' }}>
        Foldline<em>.</em>
      </strong>
      <span>Offline preview · Sample prices</span>
    </div>
    <Demo search="?mode=desk" settings={{ automationPrice: 1950, softwarePrice: 5900 }} />
    <dialog style={{ maxWidth: 'min(440px,92vw)', border: 0, padding: 28 }}>
      <h2 style={{ fontSize: 32 }}></h2>
      <p></p>
      <p style={{ marginBlock: 20 }}>
        This preview shows the topic passed to the website. Booking and messaging require the running Foldline
        app. Nothing has been submitted.
      </p>
      <button className="button black" onClick={() => document.querySelector('dialog').close()}>
        Back to demo
      </button>
    </dialog>
  </main>,
)
