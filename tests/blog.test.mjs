import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { createBlog, BlogError } from '../blog.mjs'
import { articles } from '../src/articles.js'

const path = '/api/admin/blog'
const article = {
  slug: 'test-article',
  title: 'One job to try',
  date: '2024-12-17',
  summary: 'An example for a small business.',
  category: 'Getting started',
  sections: [{ title: 'Start here', paragraphs: ['Start with a dummy record.'] }],
  sources: [{ title: 'Example evidence', url: 'https://example.com/report' }],
  takeaway: 'Ask your team to review the results.',
}
function setup(t, initial = []) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const blog = createBlog(db, initial)
  const change = (action, revision, updates = {}) =>
    blog.admin('POST', path, { action, revision, article: { ...article, ...updates } }).posts[0]
  return { blog, db, change }
}
function issue(status) {
  return (e) => e instanceof BlogError && e.status === status && !!e.message
}
test('blog starts empty when no articles are supplied and rejects unsupported routes and actions', (t) => {
  const { blog, change } = setup(t)
  assert.deepEqual(blog.published(), [])
  assert.deepEqual(blog.admin('GET', path), { posts: [] })
  assert.throws(() => blog.admin('GET', path + '/other'), issue(404))
  assert.throws(() => blog.admin('DELETE', path), issue(405))
  assert.throws(() => change('other', 0), issue(400))
  assert.throws(() => change('publish', -1), issue(400))
  assert.throws(() => change('unpublish', 0), issue(400))
})
test('bundled articles are valid, sourced and listed newest first', (t) => {
  const { blog } = setup(t, articles)
  const publicPosts = blog.published()
  assert.ok(publicPosts.length >= 5)
  assert.equal(publicPosts.length, articles.length)
  assert.ok(publicPosts.every((p, i) => p.sources.length && (!i || publicPosts[i - 1].date >= p.date)))
  assert.deepEqual(
    blog.admin('GET', path).posts.map((p) => p.article.slug),
    articles.map((a) => a.slug),
  )
})
test('incomplete drafts are private and cannot be published', (t) => {
  const { blog, change } = setup(t)
  const draft = {
    category: '',
    summary: '',
    takeaway: '',
    sections: [{ title: '', paragraphs: [] }],
    sources: [{ title: '', url: '' }],
  }
  const saved = change('save', 0, draft)
  assert.equal(saved.live, false)
  assert.equal(saved.revision, 1)
  assert.throws(() => change('publish', 1, draft), issue(400))
  assert.deepEqual(blog.published(), [])
  assert.deepEqual(blog.admin('GET', path).posts, [saved])
  change('publish', 1)
  assert.deepEqual(blog.published(), [article])
})
test('draft edits leave the published snapshot untouched until republished', (t) => {
  const { blog, change } = setup(t)
  const next = { title: 'Updated title', summary: 'A changed summary.' }
  change('publish', 0)
  const saved = change('save', 1, next)
  assert.equal(saved.live, true)
  assert.equal(saved.changed, true)
  assert.equal(saved.revision, 2)
  assert.deepEqual(blog.published(), [article])
  const updated = change('publish', 2, next)
  assert.equal(updated.changed, false)
  assert.deepEqual(blog.published(), [{ ...article, ...next }])
})
test('unpublishing preserves private edits across restarts without reseeding', (t) => {
  const { blog, change, db } = setup(t, [article])
  change('save', 1, { title: 'Keep this draft' })
  const result = change('unpublish', 2)
  assert.equal(result.live, false)
  assert.equal(result.article.title, 'Keep this draft')
  assert.deepEqual(blog.published(), [])
  const reopened = createBlog(db, [article])
  assert.deepEqual(reopened.published(), [])
  assert.deepEqual(reopened.admin('GET', path).posts, [result])
  assert.throws(() => change('unpublish', 3), issue(409))
  change('publish', 3)
  assert.deepEqual(reopened.published(), [article])
})
test('conflicting slugs, stale updates and stale unpublishing do not overwrite work', (t) => {
  const { blog, change } = setup(t, [article])
  assert.throws(() => change('save', 0), issue(409))
  change('save', 1, { title: 'Recent update' })
  for (const action of ['save', 'publish', 'unpublish']) assert.throws(() => change(action, 1), issue(409))
  assert.deepEqual(blog.published(), [article])
  assert.equal(blog.admin('GET', path).posts[0].article.title, 'Recent update')
})
test('editor rejects unsafe addresses and markup in both drafts and live posts', (t) => {
  const { blog, change } = setup(t)
  for (const action of ['save', 'publish']) {
    for (const url of [
      'http://example.com',
      'https://person@example.com',
      'javascript:alert(1)',
      'https://example.com/path with spaces',
    ]) {
      assert.throws(() => change(action, 0, { sources: [{ title: 'Source', url }] }), issue(400))
    }
    for (const slug of ['..', 'a--b', 'a#b', 'x/y', 'Bad Name', 'test?query=one']) {
      assert.throws(() => change(action, 0, { slug }), issue(400))
    }
    for (const key of ['title', 'summary', 'takeaway', 'category']) {
      assert.throws(() => change(action, 0, { [key]: '<iframe>html</iframe>' }), issue(400))
    }
  }
  assert.deepEqual(blog.admin('GET', path).posts, [])
})
test('publication checks dates, sources, sections and copy limits before a write', (t) => {
  const { blog, change } = setup(t)
  for (const edit of [
    { date: '9999-12-31' },
    { date: '2025-02-29' },
    { title: '   ' },
    { summary: 'x'.repeat(601) },
    { sections: [] },
    { sections: [{ title: 'Test', paragraphs: ['  '] }] },
    { sources: [] },
    { sources: [{ title: '', url: 'https://example.com' }] },
    { sources: [{ title: 'Source', url: '' }] },
    { sections: Array(13).fill(article.sections[0]) },
    { sections: [{ title: 'Text', paragraphs: Array(12).fill('X'.repeat(5000)) }] },
  ])
    assert.throws(() => change('publish', 0, edit), issue(400))
  assert.deepEqual(blog.published(), [])
})
