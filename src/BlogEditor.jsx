import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Eye, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import './blog-editor.css'

const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Dublin' }).format(new Date())
const prettyDate = (date) =>
  new Date(date).toLocaleDateString('en-IE', { dateStyle: 'long', timeZone: 'Europe/Dublin' })
const slugify = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 100)
    .replace(/^-|-$/g, '')
const publicLink = (a) => '/blog/' + a.slug
const statusOf = (p) => (!p.live ? 'Draft' : p.changed ? 'Live with draft changes' : 'Published')
const blank = () => ({
  title: '',
  slug: '',
  date: today(),
  category: '',
  summary: '',
  takeaway: '',
  sections: [{ title: '', text: '' }],
  sources: [{ title: '', url: '' }],
})
const forEditing = (a) => ({
  ...a,
  sections: a.sections.map((s) => ({ title: s.title, text: s.paragraphs.join('\n\n') })),
})
const forSaving = (a) => ({
  ...a,
  sections: a.sections.map((s) => ({
    title: s.title,
    paragraphs: s.text
      .split(/\n\s*\n/)
      .map((x) => x.trim())
      .filter(Boolean),
  })),
})

async function request(payload) {
  const res = await fetch('/api/admin/blog', {
    cache: 'no-store',
    method: payload ? 'POST' : 'GET',
    headers: payload ? { 'Content-Type': 'application/json' } : {},
    body: payload ? JSON.stringify(payload) : undefined,
  })
  if (res.status === 401) window.dispatchEvent(new Event('sessionexpired'))
  const response = await res.json().catch(() => null)
  if (!res.ok || !Array.isArray(response?.posts))
    throw new Error(response?.error || 'Could not load articles. Please try again.')
  return response.posts
}

function ReadingCopy({ article: a }) {
  return (
    <article className="p-panel p-pad be-preview">
      <span className="p-label">Private preview</span>
      <h2>{a.title || 'Untitled article'}</h2>
      <small>{[a.category, a.date && prettyDate(a.date)].filter(Boolean).join(' · ')}</small>
      <p>{a.summary}</p>
      {a.sections.map((s, i) => (
        <section key={i}>
          <h3>{s.title || 'Section ' + (i + 1)}</h3>
          {s.paragraphs.map((text, j) => (
            <p key={j}>{text}</p>
          ))}
        </section>
      ))}
      {a.takeaway && (
        <aside>
          <h3>Key takeaway</h3>
          <p>{a.takeaway}</p>
        </aside>
      )}
      <h3>Sources</h3>
      {a.sources.map((s, i) => {
        let url
        try {
          url = new URL(s.url)
        } catch {
          /* incomplete drafts are allowed */
        }
        return url?.protocol === 'https:' && !url.username && !url.password ? (
          <a href={url.href} key={i} target="_blank" rel="noopener noreferrer">
            {s.title || url.hostname} <ArrowUpRight size={15} />
          </a>
        ) : (
          <p key={i}>{s.title || 'Source ' + (i + 1)} · Add a full secure link</p>
        )
      })}
    </article>
  )
}

function EditFields({ post, value: a, change }) {
  const [custom, setCustom] = useState(false)
  const replace = (key, i, values) =>
    change({ [key]: a[key].map((s, j) => (j === i ? { ...s, ...values } : s)) })
  function remove(key, i) {
    if (
      Object.values(a[key][i]).some(Boolean) &&
      !window.confirm('Remove this ' + (key === 'sections' ? 'section' : 'source') + ' from your draft?')
    )
      return
    change({ [key]: a[key].filter((_, j) => i !== j) })
  }
  return (
    <div className="be-fields">
      <section className="p-panel p-pad">
        <h2>Article details</h2>
        <p>
          Save a draft with a title, date and web address. Complete every field before publishing. Use plain
          text throughout.
        </p>
        <label>
          Article title
          <input
            name="title"
            value={a.title}
            maxLength={160}
            onChange={(e) => {
              const title = e.target.value
              change({ title, ...(!post && !custom && { slug: slugify(title) }) })
            }}
          />
        </label>
        <label>
          Web address after /blog/
          <input
            name="slug"
            value={a.slug}
            maxLength={100}
            readOnly={!!post}
            spellCheck="false"
            onChange={(e) => {
              setCustom(true)
              change({ slug: e.target.value })
            }}
          />
        </label>
        <small>
          {post
            ? 'This address stays the same when you edit the article.'
            : 'Use lower-case letters, numbers and hyphens. The address is fixed once saved.'}
        </small>
        <div className="be-split">
          <label>
            Category
            <input
              name="category"
              value={a.category}
              maxLength={60}
              onChange={(e) => change({ category: e.target.value })}
            />
          </label>
          <label>
            Article date
            <input
              name="date"
              type="date"
              value={a.date}
              onChange={(e) => change({ date: e.target.value })}
            />
          </label>
        </div>
        <label>
          Summary
          <textarea
            name="summary"
            rows={3}
            value={a.summary}
            maxLength={600}
            onChange={(e) => change({ summary: e.target.value })}
          />
        </label>
      </section>
      <section className="p-panel p-pad">
        <h2>Article text</h2>
        <p>Leave a blank line between paragraphs. Explain what each finding means for an Irish business.</p>
        {a.sections.map((s, i) => (
          <div className="be-block" key={i}>
            <div className="p-row">
              <h3>Section {i + 1}</h3>
              {a.sections.length > 1 && (
                <button
                  type="button"
                  className="p-text danger"
                  aria-label={'Remove section ' + (i + 1)}
                  onClick={() => remove('sections', i)}
                >
                  <Trash2 size={15} />
                  Remove
                </button>
              )}
            </div>
            <label>
              Heading {i + 1}
              <input
                value={s.title}
                maxLength={180}
                onChange={(e) => replace('sections', i, { title: e.target.value })}
              />
            </label>
            <label>
              Text {i + 1}
              <textarea
                rows={7}
                value={s.text}
                onChange={(e) => replace('sections', i, { text: e.target.value })}
              />
            </label>
          </div>
        ))}
        <button
          type="button"
          className="p-button plain"
          disabled={a.sections.length >= 12}
          onClick={() => change({ sections: [...a.sections, { title: '', text: '' }] })}
        >
          <Plus size={16} />
          Add section
        </button>
        <label>
          Key takeaway
          <textarea
            name="takeaway"
            rows={3}
            value={a.takeaway}
            maxLength={700}
            onChange={(e) => change({ takeaway: e.target.value })}
          />
        </label>
      </section>
      <section className="p-panel p-pad">
        <h2>Sources</h2>
        <p>Include at least one original source. Check the facts, figures and links before you publish.</p>
        {a.sources.map((s, i) => (
          <div className="be-block" key={i}>
            <div className="p-row">
              <h3>Source {i + 1}</h3>
              {a.sources.length > 1 && (
                <button
                  type="button"
                  className="p-text danger"
                  aria-label={'Remove source ' + (i + 1)}
                  onClick={() => remove('sources', i)}
                >
                  <Trash2 size={15} />
                  Remove
                </button>
              )}
            </div>
            <label>
              Source name {i + 1}
              <input
                value={s.title}
                maxLength={300}
                onChange={(e) => replace('sources', i, { title: e.target.value })}
              />
            </label>
            <label>
              Source link {i + 1}
              <input
                type="url"
                placeholder="https://"
                value={s.url}
                maxLength={2000}
                onChange={(e) => replace('sources', i, { url: e.target.value })}
              />
            </label>
          </div>
        ))}
        <button
          type="button"
          className="p-button plain"
          disabled={a.sources.length >= 12}
          onClick={() => change({ sources: [...a.sources, { title: '', url: '' }] })}
        >
          <Plus size={16} />
          Add source
        </button>
      </section>
    </div>
  )
}

export default function BlogEditor() {
  const [posts, setPosts] = useState(null)
  const [post, setPost] = useState(null)
  const [draft, setDraft] = useState(null)
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const dirty = Boolean(
    draft && (!post || JSON.stringify(forSaving(draft)) !== JSON.stringify(post.article)),
  )
  const titleRef = useRef(null)
  function jump() {
    requestAnimationFrame(() => titleRef.current?.focus())
  }
  function change(values) {
    setDraft({ ...draft, ...values })
    setMessage('')
    setError('')
  }
  async function load() {
    setBusy(true)
    setError('')
    try {
      setPosts(await request())
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    load()
  }, [])
  useEffect(() => {
    if (!dirty) return
    function warn(e) {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function open(p) {
    setPost(p)
    setDraft(p ? forEditing(p.article) : blank())
    setError('')
    setMessage('')
    setPreview(false)
    jump()
  }
  function back() {
    if (dirty && !window.confirm('Discard your unsaved changes and return to the articles?')) return
    setDraft(null)
    setError('')
    setMessage('')
    jump()
  }
  async function act(action) {
    if (busy) return
    if (action === 'publish' && !window.confirm('Publish this article on the website now?')) return
    if (
      action === 'unpublish' &&
      !window.confirm('Remove the live article from the website? The draft will stay here.')
    )
      return
    setBusy(true)
    setError('')
    setMessage('')
    const data = forSaving(draft)
    try {
      const next = await request({ action, article: data, revision: post?.revision || 0 })
      const updated = next.find((p) => p.article.slug === data.slug.trim())
      setPosts(next)
      setPost(updated)
      setDraft(forEditing(updated.article))
      setMessage(
        { save: 'Draft saved.', publish: 'Article published.', unpublish: 'Article unpublished.' }[action],
      )
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  if (!draft)
    return (
      <section className="be-blog">
        <div className="p-heading">
          <h1 tabIndex={-1} ref={titleRef}>
            Blog <small>{posts?.length}</small>
          </h1>
          <div className="p-row">
            <button className="p-button plain" onClick={load} disabled={busy}>
              <RefreshCw size={15} />
              Refresh
            </button>
            <button className="p-button" disabled={!posts || busy} onClick={() => open(null)}>
              <Plus size={16} />
              New article
            </button>
          </div>
        </div>
        {error && (
          <p className="p-error" role="alert">
            {error}
          </p>
        )}
        <div className="p-panel">
          <div className="p-panel-title">
            <h2>Articles</h2>
            <a className="p-text" href="/blog" target="_blank" rel="noopener noreferrer">
              View blog <ArrowUpRight size={16} />
            </a>
          </div>
          {!posts && busy && (
            <p className="p-pad" role="status">
              Loading articles…
            </p>
          )}
          {posts?.length === 0 && (
            <div className="p-empty">
              <h3>No articles yet</h3>
              <p>Choose New article to start your first draft.</p>
            </div>
          )}
          {posts?.map((p) => (
            <button key={p.article.slug} className="be-entry" onClick={() => open(p)} disabled={busy}>
              <span>
                <small>
                  {prettyDate(p.article.date)} {p.article.category && ' · ' + p.article.category}
                </small>
                <strong>{p.article.title}</strong>
              </span>
              <span>
                {statusOf(p)} <Pencil size={16} />
              </span>
            </button>
          ))}
        </div>
      </section>
    )

  return (
    <section className="be-blog be-editor">
      <div className="p-heading">
        <button className="p-text" disabled={busy} onClick={back}>
          <ArrowLeft size={16} />
          All articles
        </button>
        {post?.live && (
          <a className="p-text" href={publicLink(post.article)} target="_blank" rel="noopener noreferrer">
            View live article
            <ArrowUpRight size={16} />
          </a>
        )}
      </div>
      <div className="p-heading">
        <h1 tabIndex={-1} ref={titleRef}>
          {post ? 'Edit article' : 'New article'}
        </h1>
        <span className="p-label">{post ? statusOf(post) : 'New draft'}</span>
      </div>
      <fieldset hidden={preview} disabled={busy}>
        <EditFields value={draft} post={post} change={change} />
      </fieldset>
      {preview && <ReadingCopy article={forSaving(draft)} />}
      <footer className="p-panel">
        {error ? (
          <p role="alert" className="p-error">
            {error}
          </p>
        ) : (
          <small role="status">
            {message ||
              (dirty
                ? 'Unsaved changes'
                : post?.changed
                  ? 'Draft changes are private until you publish.'
                  : 'No unsaved changes')}
          </small>
        )}
        <div className="be-tools">
          <button
            type="button"
            className="p-button plain"
            onClick={() => {
              setPreview(!preview)
              jump()
            }}
          >
            {preview ? (
              <>
                <Pencil size={16} />
                Edit
              </>
            ) : (
              <>
                <Eye size={16} />
                Preview
              </>
            )}
          </button>
          {post?.live && (
            <button className="p-text danger" disabled={dirty || busy} onClick={() => act('unpublish')}>
              Unpublish
            </button>
          )}
          <button className="p-button plain" disabled={!dirty || busy} onClick={() => act('save')}>
            Save draft
          </button>
          <button
            className="p-button"
            disabled={busy || (post?.live && !post.changed && !dirty)}
            onClick={() => act('publish')}
          >
            Publish
          </button>
        </div>
      </footer>
    </section>
  )
}
