import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { articles } from '../src/articles.js'
import { services, sectors } from '../src/content.js'

const origin = 'https://foldline.example'
async function site(t, env = {}) {
  const data = await mkdtemp(join(tmpdir(), 'foldline-search-'))
  const password = crypto.randomUUID()
  const server = spawn(process.execPath, ['server.mjs'], {
    cwd: new URL('../', import.meta.url),
    env: {
      PORT: '0',
      HOST: '127.0.0.1',
      PUBLIC_ORIGIN: origin,
      NODE_ENV: 'production',
      DATA_DIR: data,
      ADMIN_PASSWORD: password,
      ...env,
    },
  })
  t.after(async () => {
    if (server.exitCode === null && server.signalCode === null) {
      const close = once(server, 'close')
      server.kill()
      await close
    }
    await rm(data, { force: true, recursive: true })
  })
  let err = ''
  server.stderr.on('data', (chunk) => {
    err += chunk
  })
  const address = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => server.kill(), 15000)
    server.once('error', reject)
    server.once('close', () => {
      clearTimeout(timeout)
      reject(new Error('Server closed. ' + err))
    })
    server.stdout.on('data', (chunk) => {
      const match = chunk.toString().match(/listening on port (\d+)/)
      if (match) {
        clearTimeout(timeout)
        resolve('http://127.0.0.1:' + match[1])
      }
    })
  })
  const get = (path, opts) => fetch(address + path, opts)
  const text = async (path) => {
    const r = await get(path)
    assert.equal(r.status, 200, path)
    return r.text()
  }
  async function edit(settings) {
    const headers = { origin, 'content-type': 'application/json' }
    const login = await get('/api/admin/login', {
      headers,
      method: 'POST',
      body: JSON.stringify({ password }),
    })
    assert.equal(login.status, 200)
    const cookie = login.headers.get('set-cookie').split(';')[0]
    const patch = await get('/api/admin/settings', {
      headers: { ...headers, cookie },
      method: 'PATCH',
      body: JSON.stringify(settings),
    })
    assert.equal(patch.status, 200)
    await patch.text()
  }
  return { get, text, edit }
}

function graph(html) {
  const parts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  assert.equal(parts.length, 1)
  const data = JSON.parse(parts[0][1])
  assert.equal(data['@context'], 'https://schema.org')
  const [org, site, page] = data['@graph']
  assert.equal(org['@type'], 'Organization')
  assert.equal(site['@type'], 'WebSite')
  assert.equal(site.publisher['@id'], org['@id'])
  assert.equal(page.isPartOf['@id'], site['@id'])
  return { org, page }
}

test('the sitemap and rendered search metadata agree on every public URL, independent of query strings', async (t) => {
  const { text, get } = await site(t)
  const xml = await text('/sitemap.xml')
  const urls = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), (match) => match[1])
  const paths = [
    '/',
    '/demo',
    '/book',
    '/managed',
    '/contact',
    '/about',
    '/privacy',
    '/blog',
    ...services.map((item) => '/services/' + item.slug),
    ...sectors.map((item) => '/industries/' + item.slug),
    ...articles.map((item) => '/blog/' + item.slug),
  ]
  assert.deepEqual(urls.sort(), paths.map((path) => origin + path).sort())
  const titles = new Set(),
    descriptions = new Set()
  for (const url of urls) {
    const path = new URL(url).pathname
    const response = await get(path + '?utm_source=sample-source')
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('x-robots-tag'), null)
    const html = await response.text()
    const head = html.slice(0, html.indexOf('</head>'))
    assert.ok(head.includes('<link rel="canonical" href="' + url + '">'), path)
    assert.equal(head.match(/rel="canonical"/g)?.length, 1)
    assert.equal(head.match(/name="description"/g)?.length, 1)
    assert.ok(head.includes('property="og:url" content="' + url + '"'))
    assert.ok(head.includes('property="og:image" content="' + origin + '/art/foldline-share.webp"'))
    assert.ok(head.includes('name="twitter:card" content="summary_large_image"'))
    assert.doesNotMatch(head, /noindex|sample-source|127\.0\.0\.1|localhost/)
    const { org, page } = graph(head)
    assert.equal(page.url, url)
    assert.equal(page.inLanguage, 'en-IE')
    assert.ok(!org.legalName && !org.email && !org.telephone && !org.address)
    if (path !== '/') assert.equal(page.breadcrumb.itemListElement.at(-1).item, url)
    if (/^\/(managed|services|industries)/.test(path)) {
      assert.equal(page.mainEntity['@type'], 'Service')
      assert.equal(page.mainEntity.provider['@id'], org['@id'])
      assert.equal(page.mainEntity.areaServed.name, 'Ireland')
    }
    titles.add(page.name)
    descriptions.add(page.description)
  }
  assert.equal(titles.size, urls.length)
  assert.equal(descriptions.size, urls.length)
})

test('published article markup credits visible sources, dates, cover and author and matches RSS', async (t) => {
  const { text } = await site(t)
  const feed = await text('/feed.xml')
  assert.ok(feed.includes('href="' + origin + '/feed.xml" rel="self"'))
  const posts = graph(await text('/blog')).page.mainEntity.blogPost
  for (const post of articles) {
    const path = '/blog/' + post.slug
    const html = await text(path)
    const { org, page } = graph(html)
    const article = page.mainEntity
    assert.ok(feed.includes('<link>' + origin + path + '</link>'))
    assert.ok(posts.find((p) => p['@id'] === article['@id'] && p.headline === post.title))
    assert.ok(html.includes('property="og:type" content="article"'))
    assert.equal(article['@type'], 'BlogPosting')
    assert.equal(article.datePublished, post.date)
    assert.equal(article.author['@id'], org['@id'])
    assert.equal(article.headline, post.title)
    assert.ok(html.includes('src="' + new URL(article.image).pathname + '"'))
    assert.deepEqual(
      article.citation.map((c) => c.url),
      post.sources.map((s) => s.url),
    )
    assert.equal(page.breadcrumb.itemListElement[1].item, origin + '/blog')
  }
})

test('live company fields, service summaries and VAT-exclusive pricing survive safe JSON and HTML encoding', async (t) => {
  const { text, edit } = await site(t)
  const legalName = 'A & B </script><em>Test</em> Ltd'
  const summary = 'A "quoted" summary & </script> text'
  await edit({
    legalName,
    email: 'team@example.org',
    reviewPrice: '620',
    automationPrice: '2550',
    'summary-workflow-automation': summary,
  })
  const home = await text('/')
  const { org } = graph(home)
  assert.equal(org.legalName, legalName)
  assert.equal(org.email, 'team@example.org')
  assert.ok(!home.includes('</script><em>Test'))
  const [review, project] = org.hasOfferCatalog.itemListElement.map((item) => item.priceSpecification)
  assert.equal(review.price, 620)
  assert.equal(project.minPrice, 2550)
  assert.equal(project.price, undefined)
  assert.equal(project.priceCurrency, 'EUR')
  assert.equal(project.valueAddedTaxIncluded, false)
  const html = await text('/services/workflow-automation')
  assert.equal(graph(html).page.mainEntity.description, summary)
  assert.ok(html.includes('A &quot;quoted&quot; summary &amp; &lt;/script&gt; text'))
  const plans = graph(await text('/managed')).page.mainEntity.offers
  assert.ok(plans.every((p) => p.eligibleDuration.value === 12 && p.priceSpecification.unitCode === 'MON'))
})

test('search agents can reach public pages while private screens, APIs and missing pages stay out of search', async (t) => {
  const { get, text } = await site(t)
  const robots = await text('/robots.txt')
  for (const name of ['Googlebot', 'OAI-SearchBot', 'ChatGPT-User', '*']) {
    assert.ok(robots.includes('User-agent: ' + name + '\n'))
  }
  assert.ok(robots.includes('Sitemap: ' + origin + '/sitemap.xml'))
  assert.ok(robots.includes('User-agent: GPTBot\nDisallow: /\n'))
  for (const path of ['/admin', '/client', '/api/']) assert.ok(robots.includes('Disallow: ' + path + '\n'))
  for (const path of [
    '/admin/sales',
    '/client',
    '/api/settings',
    '/api/admin/sales',
    '/blog/absent',
    '/missing.pdf',
  ]) {
    const r = await get(path)
    assert.match(r.headers.get('x-robots-tag'), /noindex/, path)
    assert.doesNotMatch(await r.text(), /rel="canonical"|application\/ld\+json|property="og:/, path)
  }
  for (const [path, target] of [
    ['/index.html', '/'],
    ['/blog/', '/blog'],
    ['/demo/?example=job', '/demo?example=job'],
  ]) {
    const r = await get(path, { redirect: 'manual' })
    assert.equal(r.status, 308)
    assert.equal(r.headers.get('location'), target)
  }
})

test('development previews and HTTPS staging are excluded from indexing', async (t) => {
  for (const env of [{ NODE_ENV: 'test', PUBLIC_ORIGIN: '' }, { SEARCH_INDEXING: 'false' }]) {
    const { get, text } = await site(t, env)
    const r = await get('/')
    assert.match(r.headers.get('x-robots-tag'), /noindex/)
    const html = await r.text()
    assert.ok(html.includes('name="robots" content="noindex, nofollow"'))
    assert.equal(await text('/robots.txt'), 'User-agent: *\nDisallow: /\n')
    if (!env.PUBLIC_ORIGIN && env.NODE_ENV === 'test') {
      assert.doesNotMatch(html, /rel="canonical"|application\/ld\+json/)
      assert.equal((await get('/sitemap.xml')).status, 404)
    }
  }
})

test('the physical examples, article covers and share card are local WebP assets', async (t) => {
  const { get } = await site(t)
  for (const name of ['scanner', 'clipboard', 'inbox', 'emblem', 'dispatch', 'foldline-share']) {
    const res = await get('/art/' + name + '.webp')
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('content-type'), 'image/webp')
    assert.match(res.headers.get('cache-control'), /max-age=3600/)
    const bytes = Buffer.from(await res.arrayBuffer())
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
    assert.ok(bytes.length < 250000)
  }
})

test('experience belongs to proposed engineers, never the structured company profile, and can be removed', async (t) => {
  const { text, edit } = await site(t)
  assert.doesNotMatch(await text('/'), /data-employer=/)
  await edit({'network-0':'Meta','network-1':'Google','network-2':'Microsoft','network-3':'J.P. Morgan'})
  const home = await text('/')
  assert.match(home, /Engineers in our network/)
  assert.match(home, /href="\/about#team"/)
  const firms = ['Meta', 'Google', 'Microsoft', 'J.P. Morgan']
  for (const name of firms) {
    assert.ok(home.includes('data-employer="' + name + '"'))
    assert.ok(!JSON.stringify(graph(home).org).includes(name))
  }
  assert.match(await text('/about'), /do not endorse Foldline/)
  await edit({ 'network-0': '', 'network-1': '', 'network-2': '', 'network-3': '' })
  assert.doesNotMatch(await text('/'), /data-employer=/)
  assert.doesNotMatch(await text('/about'), /have offered to work/)
})

test('every buying guide includes live costs and links to a published article', async (t) => {
  const { text, edit } = await site(t)
  await edit({ reviewPrice: '669', automationPrice: '2721', softwarePrice: '7149' })
  for (const [prefix, items] of [
    ['/services/', services],
    ['/industries/', sectors],
  ]) {
    for (const item of items) {
      const guide = (await text(prefix + item.slug)).split('class="wrap section buyer-guide"')[1]
      assert.ok(guide?.includes(['€669', '€2,721', '€7,149'][item.tier] + ' ex VAT'))
      assert.ok(articles.some((a) => guide.includes('href="/blog/' + a.slug + '"')))
    }
  }
})
