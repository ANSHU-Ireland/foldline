import React from 'react'
import { renderToString } from 'react-dom/server'
import { PublicSite, entries, hrefFor } from './Site'
import { coverUrl } from './Blog'
import { tiers } from './content'
import { rates } from './sales-plan'

// These are the same public routes that the server uses to build the sitemap.
// Use the actual public summaries, prices and bylines rather than a second CMS.
const topics = {
  'workflow-automation': 'Workflow automation for Irish businesses',
  'custom-software': 'Custom software development in Ireland',
  'ai-implementation': 'AI implementation for Irish businesses',
  'systems-integration': 'Business software integration in Ireland',
  logistics: 'Delivery docket automation for Irish distributors',
  'field-services': 'Field service software for Irish teams',
  'professional-services': 'Client onboarding for Irish professional services',
}
const pages = new Map([
  [
    '/',
    [
      'AI consulting and workflow automation in Ireland',
      'Foldline helps Irish businesses automate paperwork, connect existing tools and build custom software. Compare project prices and try a working demo.',
    ],
  ],
  [
    '/managed',
    [
      'Managed AI and software services in Ireland',
      'Compare monthly support for Irish operations teams, check the annual cost and try your own figures before arranging a call.',
    ],
  ],
  [
    '/demo',
    [
      'Workflow automation demo and savings calculator',
      'Check an Irish delivery docket, job sheet or order email. See how the work changes and estimate how much time you could save.',
    ],
  ],
  [
    '/blog',
    [
      'AI in practice for Irish businesses',
      'Read the research behind AI adoption in Ireland and try practical tests for document checks, data protection and the cost of office work.',
    ],
  ],
  [
    '/book',
    ['Book a free consultation', 'Choose a time for a free 30-minute phone consultation with Foldline.'],
  ],
  [
    '/contact',
    [
      'Contact our Irish consultancy',
      'Ask Foldline about a software or automation project and get a private link to follow the conversation.',
    ],
  ],
  [
    '/about',
    [
      'Our approach to AI and software in Ireland',
      'See how Foldline works with your team, from agreeing a fixed price to testing the software and handing over the code.',
    ],
  ],
  [
    '/privacy',
    [
      'Privacy notice',
      'How Foldline handles enquiries, appointments, business introductions and private client messages.',
    ],
  ],
  ...entries.map((item) => [hrefFor(item), [topics[item.slug] || item.name, item.short, item]]),
])
export const routes = [...pages.keys()]
function escape(s) {
  return s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

const ireland = { '@type': 'Country', name: 'Ireland' }
const sharePath = '/art/foldline-share.webp'
const shareAlt = 'Foldline’s orange desktop scanner checking a sample delivery docket.'

function organisation(origin, settings) {
  return {
    '@type': 'Organization',
    '@id': origin + '/#organization',
    name: 'Foldline',
    url: origin + '/',
    logo: origin + '/mark.svg',
    areaServed: ireland,
    legalName: settings.legalName || undefined,
    address: settings.address || undefined,
    email: settings.email || undefined,
    telephone: settings.phone || undefined,
    vatID: settings.vatNumber || undefined,
    identifier: settings.registrationNumber
      ? { '@type': 'PropertyValue', propertyID: 'Irish CRO number', value: settings.registrationNumber }
      : undefined,
  }
}
function offer(name, amount, unit) {
  const monthly = unit === 'month'
  return {
    '@type': 'Offer',
    name,
    itemOffered: { '@type': 'Service', name },
    ...(monthly && { eligibleDuration: { '@type': 'QuantitativeValue', value: 12, unitCode: 'MON' } }),
    priceSpecification: {
      '@type': monthly ? 'UnitPriceSpecification' : 'PriceSpecification',
      [unit === 'from' ? 'minPrice' : 'price']: Number(amount),
      priceCurrency: 'EUR',
      valueAddedTaxIncluded: false,
      ...(monthly && { unitCode: 'MON' }),
    },
  }
}
function linkedData({ path, origin, title, description, item, settings, current }) {
  const url = origin + path
  const org = organisation(origin, settings)
  const publisher = { '@id': org['@id'] }
  const site = {
    '@type': 'WebSite',
    '@id': origin + '/#website',
    url: origin + '/',
    name: 'Foldline',
    inLanguage: 'en-IE',
    publisher,
  }
  const page = {
    '@type':
      { '/about': 'AboutPage', '/contact': 'ContactPage', '/blog': 'CollectionPage' }[path] || 'WebPage',
    '@id': url + '#webpage',
    url,
    name: title,
    description,
    inLanguage: 'en-IE',
    isPartOf: { '@id': site['@id'] },
    publisher,
  }
  if (path !== '/') {
    const crumbs = [['Foldline', '/']]
    if (current) crumbs.push(['AI in practice', '/blog'])
    crumbs.push([item?.name || title, path])
    page.breadcrumb = {
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map(([name, route], index) => ({
        '@type': 'ListItem',
        name,
        position: index + 1,
        item: origin + route,
      })),
    }
  }
  if (path === '/') {
    org.hasOfferCatalog = {
      '@type': 'OfferCatalog',
      name: 'One-off projects',
      itemListElement: tiers.map(({ key, name }) =>
        offer(name, settings[key], key === 'reviewPrice' ? 'fixed' : 'from'),
      ),
    }
    page.mainEntity = publisher
  } else if (path === '/about') {
    page.mainEntity = publisher
  } else if (item || path === '/managed') {
    page.mainEntity = {
      '@type': 'Service',
      '@id': url + '#service',
      url,
      name: title,
      description,
      provider: publisher,
      areaServed: ireland,
      ...(item && item.slug !== 'ai-implementation' && {
        offers: offer(tiers[item.tier].name, settings[tiers[item.tier].key], 'from'),
      }),
      ...(path === '/managed' && {
        offers: Object.entries(rates).map(([name, amount]) => offer(name, amount, 'month')),
      }),
    }
  } else if (path === '/blog') {
    page.mainEntity = {
      '@type': 'Blog',
      '@id': url + '#blog',
      name: 'AI in practice',
      url,
      publisher,
      blogPost: settings.posts.map((post) => ({
        '@type': 'BlogPosting',
        '@id': url + '/' + post.slug + '#article',
        url: url + '/' + post.slug,
        headline: post.title,
        image: origin + coverUrl(post),
        datePublished: post.date,
        author: publisher,
      })),
    }
  } else if (current) {
    page.mainEntity = {
      '@type': 'BlogPosting',
      '@id': url + '#article',
      url,
      mainEntityOfPage: { '@id': page['@id'] },
      isPartOf: { '@id': origin + '/blog#blog' },
      headline: current.title,
      description: current.summary,
      image: origin + coverUrl(current),
      datePublished: current.date,
      articleSection: current.category,
      author: publisher,
      publisher,
      inLanguage: 'en-IE',
      citation: current.sources.map(({ title, url }) => ({ '@type': 'CreativeWork', name: title, url })),
    }
  }
  // An HTML parser recognises a closing script tag even inside JSON strings.
  const data = JSON.stringify({ '@context': 'https://schema.org', '@graph': [org, site, page] }).replace(
    /[<>&\u2028\u2029]/g,
    (char) => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'),
  )
  return '<script type="application/ld+json">' + data + '</script>'
}

function searchHead(info) {
  const { title, description, path, current, origin, indexable, known } = info
  const fullTitle = title + ' — Foldline'
  const head = [
    '<title>' + escape(fullTitle) + '</title>',
    '<meta name="description" content="' + escape(description) + '">',
    '<meta name="robots" content="' +
      (known && indexable ? 'max-image-preview:large' : 'noindex, nofollow') +
      '">',
  ]
  if (known && origin) {
    const url = origin + path
    head.push('<link rel="canonical" href="' + escape(url) + '">')
    const social = {
      'og:title': fullTitle,
      'og:description': description,
      'og:url': url,
      'og:type': current ? 'article' : 'website',
      'og:site_name': 'Foldline',
      'og:locale': 'en_IE',
      'og:image': origin + sharePath,
      'og:image:type': 'image/webp',
      'og:image:width': '1200',
      'og:image:height': '630',
      'og:image:alt': shareAlt,
      ...(current && { 'article:published_time': current.date, 'article:section': current.category }),
    }
    for (const [key, value] of Object.entries(social)) {
      head.push('<meta property="' + key + '" content="' + escape(value) + '">')
    }
    // Summary cards can reuse the matching Open Graph title, image and description.
    head.push('<meta name="twitter:card" content="summary_large_image">', linkedData(info))
  }
  return head.join('\n  ')
}

export function render(template, route, search, settings, origin, stories = [], indexable = false) {
  const path = route.replace(/\/+$/, '') || '/'
  const current = stories.find((p) => path === '/blog/' + p.slug)
  const known = Boolean(current || pages.has(path))
  const [title, summary, item] = current
    ? [current.title, current.summary]
    : pages.get(path) || ['Page not found', 'Return to the Foldline homepage.']
  const description = (item && settings['summary-' + item.slug]) || summary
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
  const meta = searchHead({ title, description, item, path, current, origin, settings, indexable, known })
  return {
    status: known ? 200 : 404,
    html: template
      .replace(/<title>.*?<\/title>/, () => meta)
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

export function sitemap(origin, stories) {
  const paths = routes.concat(stories.map(({ slug }) => '/blog/' + slug))
  return (
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    paths.map((path) => '<url><loc>' + escape(origin + path) + '</loc></url>').join('') +
    '</urlset>'
  )
}

export function rss(origin, posts) {
  const url = escape(origin)
  return (
    '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Foldline | AI in practice</title><link>' +
    url +
    '/blog</link><description>AI for Irish businesses</description><language>en-IE</language>' +
    '<atom:link href="' +
    url +
    '/feed.xml" rel="self" type="application/rss+xml"/>' +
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
