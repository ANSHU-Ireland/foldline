import React from 'react'
import { createRoot } from 'react-dom/client'
import { PublicSite } from '../src/Site'
import { copyGroups } from '../src/content'
import { articles } from '../src/articles'
import initial from '../settings.json'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '../src/styles.css'
import '../src/features.css'
import '../src/studio.css'

const settings = {
  ...initial,
  ...Object.fromEntries(copyGroups.flatMap((group) => group[2]).map(([key, , , , value]) => [key, value])),
  posts: articles,
}
createRoot(document.getElementById('root')).render(
  <PublicSite
    path={location.pathname.replace(/\/+$/, '') || '/'}
    settings={settings}
    search={location.search}
  />,
)
