import React, { useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Copy, Search, X, Rss } from 'lucide-react'

const link = (post) => '/blog/' + post.slug
const formatted = (date) =>
  new Date(date).toLocaleDateString('en-IE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Dublin',
  })
function coverArt(post) {
  switch (post.slug) {
    case 'ai-delivery-dockets':
      return 'scanner'
    case 'ai-inbox-permissions':
      return 'inbox'
    case 'test-an-ai-agent':
    case 'time-saved-by-ai':
      return 'clipboard'
    default:
      return 'emblem'
  }
}
export function coverUrl(post) {
  return '/art/' + coverArt(post) + '.webp'
}
function Byline({ post, full = false }) {
  return (
    <div className="story-meta">
      <span className="mono">{post.category}</span>
      <time dateTime={post.date}>{formatted(post.date)}</time>
      {full && <span>By Foldline · {post.minutes} min read</span>}
    </div>
  )
}
function Cover({ post }) {
  return (
    <div className={'cover cover-' + coverArt(post)} aria-hidden="true">
      <img alt="" src={coverUrl(post)} />
      <div className="cover-print mono">Foldline / Notes</div>
    </div>
  )
}
function StoryList({ posts }) {
  return (
    <div className="story-list">
      {posts.map((post, i) => (
        <a key={post.slug} href={link(post)}>
          <span className="story-n mono">0{i + 1}</span>
          <div>
            <Byline post={post} />
            <h3>{post.title}</h3>
            <p>{post.summary}</p>
          </div>
          <ArrowUpRight size={25} />
        </a>
      ))}
    </div>
  )
}
export function Journal({ posts }) {
  if (!posts.length) return null
  return (
    <section className="wrap section journal">
      <div className="label mono">The Foldline blog</div>
      <div className="section-grid">
        <div>
          <h2>
            AI in practice<em>.</em>
          </h2>
          <a className="textlink" href="/blog">
            All articles <ArrowRight size={17} />
          </a>
        </div>
        <StoryList posts={posts.slice(0, 3)} />
      </div>
    </section>
  )
}

export function Blog({ posts }) {
  const [query, filter] = useState('')
  const term = query.trim().toLocaleLowerCase('en-IE')
  const [featured, ...rest] = posts.filter((post) =>
    [post.title, post.summary, post.category].join(' ').toLocaleLowerCase('en-IE').includes(term),
  )
  return (
    <div className="wrap blog">
      <div className="label mono">The Foldline blog</div>
      <div className="lab-heading">
        <h1>
          AI in practice<em>.</em>
        </h1>
        <div className="story-search">
          <Search size={18} />
          <input
            aria-label="Search articles"
            type="search"
            value={query}
            placeholder="Search articles"
            onChange={(e) => filter(e.target.value)}
          />
          {query && (
            <button aria-label="Clear search" onClick={() => filter('')}>
              <X size={18} />
            </button>
          )}
        </div>
      </div>
      <p className="blog-intro">
        New research, useful experiments and the questions we’d ask before an Irish business pays for AI.
      </p>
      <div className="reading decide-options" role="group" aria-label="Find a topic">
        {['All', 'Docket', 'Inbox', 'Time'].map((t) => (
          <button
            key={t}
            aria-pressed={query === (t === 'All' ? '' : t)}
            onClick={() => filter(t === 'All' ? '' : t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div role="status" className="story-count">
        {term &&
          [featured, ...rest].filter(Boolean).length +
            ' matching article' +
            (featured && !rest.length ? '' : 's')}
      </div>
      {featured ? (
        <>
          <a className="feature" href={link(featured)}>
            <Cover post={featured} />
            <div className="feature-text">
              <Byline post={featured} />
              <h2>{featured.title}</h2>
              <p>{featured.summary}</p>
              <span className="textlink">
                Read article <ArrowRight size={17} />
              </span>
            </div>
          </a>
          {!!rest.length && (
            <div className="more-stories">
              <h2>More reading</h2>
              <StoryList posts={rest} />
            </div>
          )}
        </>
      ) : (
        <section className="story-empty">
          <h2>{term ? 'No matching articles' : 'Our first issue is on the way.'}</h2>
          {term ? (
            <button className="textlink" onClick={() => filter('')}>
              Show all articles
            </button>
          ) : (
            <a className="textlink" href="/demo">
              Try the demo
            </a>
          )}
        </section>
      )}
      <a className="textlink" href="/feed.xml">
        <Rss size={17} />
        Follow new articles with RSS
      </a>
    </div>
  )
}

export function Post({ post, posts }) {
  const [copied, mark] = useState('')
  async function copy() {
    const url = location.origin + link(post)
    try {
      await navigator.clipboard.writeText(url)
      mark('Copied')
    } catch {
      mark(url)
    }
  }
  const next = posts[(posts.findIndex((p) => p.slug === post.slug) + 1) % posts.length]
  return (
    <div className="wrap single-post">
      <a href="/blog" className="textlink">
        <ArrowLeft size={16} />
        All articles
      </a>
      <article>
        <div className="story-heading">
          <div>
            <Byline post={post} full />
            <h1>{post.title}</h1>
            <p>{post.summary}</p>
          </div>
          <Cover post={post} />
        </div>
        <div className="story-body">
          {post.sections.map(({ title, paragraphs }, idx) => (
            <section key={idx}>
              <h2>{title}</h2>
              {paragraphs.map((text, i) => (
                <p key={i}>{text}</p>
              ))}
            </section>
          ))}
          <aside>
            <div className="label mono">What to try</div>
            <p>{post.takeaway}</p>
            <a
              href={
                post.slug === 'time-saved-by-ai'
                  ? '/demo#calculator'
                  : post.slug === 'ai-inbox-permissions'
                    ? '/demo?example=order'
                    : '/demo'
              }
              className="textlink"
            >
              {post.slug === 'time-saved-by-ai' ? 'Try the calculator' : 'Try a sample job'}{' '}
              <ArrowRight size={16} />
            </a>
          </aside>
          <div className="sources">
            <h2>Sources</h2>
            {post.sources.map((s, i) => (
              <a href={s.url} key={i} target="_blank" rel="noopener noreferrer">
                {s.title}
                <ArrowUpRight size={16} />
              </a>
            ))}
          </div>
          <div className="actions">
            <button className="textlink" onClick={copy}>
              <Copy size={16} /> {copied === 'Copied' ? 'Link copied' : 'Copy article link'}
            </button>
            <a href="/contact" className="textlink">
              Ask us a question <ArrowRight size={16} />
            </a>
          </div>
          {copied && copied !== 'Copied' && (
            <input aria-label="Article address" readOnly value={copied} onFocus={(e) => e.target.select()} />
          )}
          {next !== post && (
            <a className="story-next" href={link(next)}>
              <span className="mono">Next article</span>
              <strong>
                {next.title} <ArrowRight size={22} />
              </strong>
            </a>
          )}
        </div>
      </article>
    </div>
  )
}
