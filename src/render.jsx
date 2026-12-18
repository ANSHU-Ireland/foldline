import React from 'react'
import { renderToString } from 'react-dom/server'
import { PublicSite, entries, hrefFor } from './Site'

const pages = new Map([
  [
    '/managed',
    [
      'Managed service',
      'Compare monthly support for Irish operations teams, check the annual cost and try your own figures before arranging a call.',
    ],
  ],
  [
    '/demo',
    [
      'Interactive demo',
      'Check an Irish delivery docket, job sheet or order email. See how the work changes and estimate how much time you could save.',
    ],
  ],
  [
    '/blog',
    [
      'AI in practice | Blog',
      'Research and examples for Irish business owners who want to know what AI can do and where to take care.',
    ],
  ],
  ['/', ['AI & Software Consultancy Ireland']],
  ['/book', ['Book a free call', 'Choose a time for a free 30-minute phone consultation with Foldline.']],
  ['/contact', ['Contact', 'Ask about a project and get a private link to follow the conversation.']],
  ['/about', ['About Foldline', 'How our independent Irish AI and software consultancy works.']],
  ['/privacy', ['Privacy notice', 'How Foldline handles enquiries, appointments and client messages.']],
  ...entries.map((item) => [hrefFor(item), [item.name, item.slug]]),
])
export const routes = [...pages.keys()]
function escape(s) {
  return s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}
export function render(template, route, search, settings, origin, stories = []) {
  const path = route.replace(/\/+$/, '') || '/'
  const current = stories.find((p) => path === '/blog/' + p.slug)
  const [title, description] = current
    ? [current.title, current.summary]
    : pages.get(path) || ['Page not found']
  const posts = (path === '/' ? stories.slice(0, 3) : stories).map((post) => {
    if (post === current)
      return {
        ...post,
        minutes: Math.max(
          1,
          Math.ceil(
            post.sections
              .flatMap((s) => s.paragraphs)
              .join(' ')
              .split(/\s+/).length / 200,
          ),
        ),
      }
    const { slug, title, summary, category, date } = post
    return { slug, title, summary, category, date }
  })
  settings = { ...settings, posts }
  const content = renderToString(<PublicSite path={path} settings={settings} search={search} />)
  const fullTitle = path === '/' ? 'Foldline — ' + title : title + ' — Foldline'
  const meta =
    '<title>' +
    escape(fullTitle) +
    '</title>' +
    '<meta property="og:title" content="' +
    escape(fullTitle) +
    '">' +
    (origin && (pages.has(path) || current)
      ? '<link rel="canonical" href="' + escape(origin + path) + '">'
      : '')
  return {
    status: pages.has(path) || current ? 200 : 404,
    html: template
      .replace(/<title>.*?<\/title>/, () => meta)
      .replace(
        /<meta name="description"[^>]+>/,
        () =>
          '<meta name="description" content="' +
          escape(settings['summary-' + description] || description || settings.intro) +
          '">',
      )
      .replace(
        '<div id="root"></div>',
        () =>
          '<div id="root" data-settings="' +
          encodeURIComponent(JSON.stringify(settings)) +
          '">' +
          content +
          '</div>',
      ),
  }
}

export function rss(origin, posts) {
  const url = escape(origin)
  return (
    '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Foldline | AI in practice</title><link>' +
    url +
    '/blog</link><description>AI for Irish businesses</description><language>en-IE</language>' +
    posts
      .map((p) => {
        const loc = url + '/blog/' + escape(p.slug)
        return (
          '<item><title>' +
          escape(p.title) +
          '</title><link>' +
          loc +
          '</link><guid>' +
          loc +
          '</guid><description>' +
          escape(p.summary) +
          '</description><pubDate>' +
          new Date(p.date).toUTCString() +
          '</pubDate></item>'
        )
      })
      .join('') +
    '</channel></rss>'
  )
}
