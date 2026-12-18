// Each row holds an editable copy and a separate public snapshot. A draft can
// change without affecting the article already circulating under its URL.
export class BlogError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function check(condition, message, status = 400) {
  if (!condition) throw new BlogError(status, message)
}

function plain(value, label, max, required) {
  check(typeof value === 'string', 'Check the ' + label + '.')
  const s = value.trim()
  check(!required || s, 'Add the ' + label + '.')
  check(s.length <= max, 'Shorten the ' + label + ' to ' + max + ' characters or fewer.')
  check(
    !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(s) && !/<\/?[a-z!][^>]*>/i.test(s),
    'Use plain text in the ' + label + '.',
  )
  return s
}

function articleData(article, publish) {
  check(article && typeof article === 'object', 'Choose an article first.')
  const slug = plain(article.slug, 'web address', 100, true)
  check(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug),
    'Use lower-case letters, numbers and single hyphens in the web address.',
  )
  const date = plain(article.date, 'date', 10, true)
  check(
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date,
    'Choose a real date.',
  )
  if (publish) {
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Dublin' }).format(new Date())
    check(date <= today, 'For publication, choose today or an earlier date in Ireland.')
  }
  const title = plain(article.title, 'article title', 160, true)
  const category = plain(article.category, 'category', 60, publish)
  const summary = plain(article.summary, 'summary', 600, publish)
  const takeaway = plain(article.takeaway, 'takeaway', 700, publish)
  check(
    Array.isArray(article.sections) && article.sections.length >= 1 && article.sections.length <= 12,
    'Include between one and twelve sections.',
  )
  check(
    Array.isArray(article.sources) && article.sources.length >= 1 && article.sources.length <= 12,
    'Include between one and twelve sources.',
  )
  const sections = article.sections.map((s, i) => {
    check(
      Array.isArray(s?.paragraphs) && s.paragraphs.length <= 40,
      'Check the paragraphs in section ' + (i + 1) + '.',
    )
    const paragraphs = s.paragraphs
      .map((p) => plain(p, 'paragraph in section ' + (i + 1), 5000, false))
      .filter(Boolean)
    const heading = plain(s.title, 'heading for section ' + (i + 1), 180, publish)
    check(!publish || paragraphs.length, 'Add text to section ' + (i + 1) + '.')
    return { title: heading, paragraphs }
  })
  const sources = article.sources.map((s, i) => {
    const title = plain(s?.title, 'name for source ' + (i + 1), 300, publish)
    const url = plain(s?.url, 'link for source ' + (i + 1), 2000, publish)
    if (url) {
      const parsed = URL.parse(url)
      check(
        /^https:\/\/[^/]/i.test(url) &&
          parsed?.protocol === 'https:' &&
          parsed.hostname &&
          !parsed.username &&
          !parsed.password &&
          !/[\s<>\\]/.test(url),
        'Use a full https:// link without login details for source ' + (i + 1) + '.',
      )
    }
    return { title, url }
  })
  const result = { slug, title, category, date, summary, sections, sources, takeaway }
  check(Buffer.byteLength(JSON.stringify(result)) <= 56000, 'Shorten the article before saving.')
  return result
}

export function createBlog(db, articles) {
  db.exec(`CREATE TABLE IF NOT EXISTS blog_posts (
    id INTEGER PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    draft TEXT NOT NULL,
    live TEXT,
    revision INTEGER NOT NULL
  ) STRICT`)
  const seed = db.prepare('INSERT OR IGNORE INTO blog_posts (slug,draft,live,revision) VALUES (?,?,?,1)')
  // Applications may restart between editing and publishing. Existing draft
  // and publication decisions always take precedence over the bundled seed.
  for (const article of [...articles].reverse()) {
    const text = JSON.stringify(articleData(article, true))
    seed.run(article.slug, text, text)
  }

  const insert = db.prepare('INSERT OR IGNORE INTO blog_posts (slug,draft,live,revision) VALUES (?,?,?,1)')
  const edit = db.prepare('UPDATE blog_posts SET draft=?,revision=revision+1 WHERE slug=? AND revision=?')
  const publish = db.prepare(
    'UPDATE blog_posts SET draft=?,live=?,revision=revision+1 WHERE slug=? AND revision=?',
  )
  const hide = db.prepare(
    'UPDATE blog_posts SET live=NULL,revision=revision+1 WHERE slug=? AND revision=? AND live IS NOT NULL',
  )
  const list = db.prepare('SELECT draft,live,revision FROM blog_posts ORDER BY id DESC')
  const live = db.prepare(
    "SELECT live FROM blog_posts WHERE live IS NOT NULL ORDER BY json_extract(live,'$.date') DESC,id DESC",
  )

  function published() {
    return live.all().map((row) => JSON.parse(row.live))
  }
  function admin(method, path, input) {
    check(path === '/api/admin/blog', 'Unknown blog endpoint.', 404)
    check(method === 'GET' || method === 'POST', 'Unsupported method.', 405)
    if (method === 'POST') {
      const { action, revision, article } = input || {}
      check(['save', 'publish', 'unpublish'].includes(action), 'Choose a valid action.')
      check(Number.isSafeInteger(revision) && revision >= 0, 'Check the article version.')
      const data = articleData(article, action === 'publish')
      const text = JSON.stringify(data)
      if (revision === 0) {
        check(action !== 'unpublish', 'Choose an existing article first.')
        check(
          insert.run(data.slug, text, action === 'publish' ? text : null).changes,
          'That web address is taken. Please choose another.',
          409,
        )
      } else {
        // Revision check and write happen in the same SQL statement to protect
        // changes made in another tab without sharing any draft with readers.
        const result =
          action === 'unpublish'
            ? hide.run(data.slug, revision)
            : action === 'publish'
              ? publish.run(text, text, data.slug, revision)
              : edit.run(text, data.slug, revision)
        check(result.changes, 'Another edit changed this article. Copy your changes before reloading.', 409)
      }
    }
    return {
      posts: list.all().map((row) => ({
        article: JSON.parse(row.draft),
        live: row.live !== null,
        changed: row.live !== null && row.live !== row.draft,
        revision: row.revision,
      })),
    }
  }
  return { published, admin }
}
