import React, { useState, useEffect, useRef } from 'react'
import {
  Play,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  Plus,
  Menu,
  X,
  Check,
  MoveUpRight,
} from 'lucide-react'
import xero from 'simple-icons/icons/xero.svg?inline'
import shopify from 'simple-icons/icons/shopify.svg?inline'
import Brand from './Brand'
import { services, sectors, tiers, processSteps, answerFields } from './content'
import Contact from './Contact'
import { Managed } from './Managed'
import { Demo, DemoIntro } from './Demo'
import { Blog, Journal, Post } from './Blog'
import defaults from '../settings.json'
export const entries = [...services, ...sectors]
export const hrefFor = (item) => (services.includes(item) ? '/services/' : '/industries/') + item.slug
const book = (name) => '/book' + (name ? '?service=' + encodeURIComponent(name) : '')
const money = (n) => '€' + Number(n).toLocaleString('en-IE')

function CallLink({ name, children = 'Book a free call', dark = false }) {
  return (
    <a className={'button ' + (dark ? 'black' : 'orange')} href={book(name)}>
      {children}
      <ArrowUpRight size={19} />
    </a>
  )
}
function Header() {
  const [mobile, showMobile] = useState(false)
  const [menu, setMenu] = useState('')
  const header = useRef(null)
  const toggle = useRef(null)
  useEffect(() => {
    if (mobile) header.current?.querySelector('nav button')?.focus()
  }, [mobile])
  const close = () => {
    showMobile(false)
    setMenu('')
  }
  useEffect(() => {
    function outside(e) {
      if (!header.current?.contains(e.target)) close()
    }
    function escape(e) {
      if (e.key !== 'Escape') return
      const expanded = header.current?.querySelector('nav button[aria-expanded=true]')
      if (expanded) {
        setMenu('')
        expanded.focus()
      } else if (mobile) {
        close()
        toggle.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [mobile])
  function dropdown(label, list, target) {
    return (
      <div className="navgroup">
        <button aria-expanded={menu === label} onClick={() => setMenu(menu === label ? '' : label)}>
          {label}
          <ChevronDown size={14} />
        </button>
        {menu === label && (
          <div className="dropdown">
            {list.map((item) => (
              <a href={hrefFor(item)} key={item.slug}>
                {item.name}
                <ArrowUpRight size={16} />
              </a>
            ))}
            {target === 'services' && (
              <a href="/managed">
                Managed service <ArrowUpRight size={16} />
              </a>
            )}
            <a href={'/#' + target}>
              All {label.toLowerCase()}
              <ArrowRight size={16} />
            </a>
          </div>
        )}
      </div>
    )
  }
  return (
    <header
      className="mast"
      ref={header}
      onClick={(e) => {
        if (e.target.closest('a')) close()
      }}
    >
      <div className="wrap">
        <Brand />
        <nav id="primary" className={mobile ? 'expanded' : ''} aria-label="Main">
          {dropdown('Services', services, 'services')}
          {dropdown('Industries', sectors, 'industries')}
          <a href="/demo">Demo</a>
          <a href="/#pricing">Pricing</a>
          <a href="/blog">Blog</a>
          <a href="/about">About</a>
          <a href="/contact">Contact</a>
        </nav>
        <CallLink dark>Book a call</CallLink>
        <button
          className="hamburger"
          ref={toggle}
          aria-controls="primary"
          aria-label={mobile ? 'Close menu' : 'Open menu'}
          aria-expanded={mobile}
          onClick={() => showMobile(!mobile)}
        >
          {mobile ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  )
}
function Gallery() {
  const [index, setIndex] = useState(0)
  const slides = [
    { art: 18, label: 'Automation', alt: 'A continuous looping fold of ribbed orange metal' },
    { art: 9, label: 'Custom software', alt: 'Thin square orange plates twisting into a tower' },
    { art: 12, label: 'Applied AI', alt: 'An interwoven orange trefoil knot' },
  ]
  const slide = slides[index]
  const x = useRef(null)
  return (
    <figure
      className="gallery"
      aria-label="Foldline sculptural studies"
      onTouchStart={(e) => {
        x.current = e.touches[0].clientX
      }}
      onTouchEnd={(e) => {
        const distance = e.changedTouches[0].clientX - x.current
        if (Math.abs(distance) > 55) setIndex((index + (distance > 0 ? 2 : 1)) % 3)
      }}
    >
      <div className="plate">
        <img
          key={slide.art}
          className={'sculpture study' + slide.art}
          src={'/art/' + slide.art + '.webp'}
          fetchPriority="high"
          alt={slide.alt}
        />
      </div>
      <figcaption>
        <span className="mono" aria-live="polite">
          Fig. 0{index + 1} <i /> {slide.label}
        </span>
        <span className="switches">
          <button aria-label="Previous sculpture" onClick={() => setIndex((index + 2) % 3)}>
            <ArrowLeft size={17} />
          </button>
          <button aria-label="Next sculpture" onClick={() => setIndex((index + 1) % 3)}>
            <ArrowRight size={17} />
          </button>
        </span>
      </figcaption>
    </figure>
  )
}
function Tools() {
  return (
    <div className="tools">
      <div className="wrap">
        <p>
          Tools we can
          <br /> connect for you.
        </p>
        <div className="logos">
          <span className="microsoft">
            <svg viewBox="0 0 25 25" width="25">
              <path d="M0 0h12v12H0zM13 0h12v12H13zM0 13h12v12H0zM13 13h12v12H13z" />
            </svg>
            Microsoft
          </span>
          <span className="google">Google</span>
          <span className="stripe">stripe</span>
          <img className="xero" src={xero} alt="Xero" />
          <span className="slack">
            <svg width="26" viewBox="0 0 24 24">
              {[0, 90, 180, 270].map((a) => (
                <g key={a} transform={'rotate(' + a + ' 12 12)'}>
                  <rect x="6.8" y="12.8" width="4.6" height="10.8" rx="2.3" />
                  <path d="M5.2 12.8v2.3a2.3 2.3 0 1 1-2.3-2.3Z" />
                </g>
              ))}
            </svg>
            slack
          </span>
          <span className="shopify">
            <img src={shopify} alt="" />
            shopify
          </span>
        </div>
      </div>
    </div>
  )
}
function Hero({ settings: { headline, intro, availability } }) {
  const hasDot = headline.endsWith('.')
  return (
    <>
      <section className="hero wrap">
        <div className="pitch">
          <div className="availability mono">
            <span />
            {availability}
          </div>
          <h1>
            {headline === defaults.headline ? (
              <>
                AI &amp; software <br />
                built for Irish <br />
                businesses
              </>
            ) : hasDot ? (
              headline.slice(0, -1)
            ) : (
              headline
            )}
            {hasDot && <em>.</em>}
          </h1>
          <p>{intro}</p>
          <div className="actions">
            <a className="button orange" href="/demo">
              Try the demo <Play size={16} fill="currentColor" />
            </a>
            <a className="button outline" href="/book">
              Book a free call <ArrowUpRight size={18} />
            </a>
          </div>
        </div>
        <Gallery />
      </section>
      <Tools />
    </>
  )
}
function Label({ children }) {
  return <div className="label mono">{children}</div>
}
function Services({ settings }) {
  const [active, setActive] = useState(0)
  return (
    <section className="wrap section" id="services">
      <Label>Services</Label>
      <div className="section-grid">
        <div>
          <h2>
            What we build<em>.</em>
          </h2>
          <p className="muted lead">
            We start with the jobs that slow your team down. Choose a service to see how it works in practice.
          </p>
        </div>
        <div className="list">
          {services.map((item, i) => (
            <div key={item.slug}>
              <button aria-expanded={active === i} onClick={() => setActive(active === i ? -1 : i)}>
                <span className="mono">0{i + 1}</span>
                {item.name}
                <Plus />
              </button>
              {active === i && (
                <div className="explain">
                  <p>{settings['summary-' + item.slug]}</p>
                  <a className="textlink" href={hrefFor(item)}>
                    See an example <ArrowRight size={17} />
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
function Industries({ settings }) {
  const [idx, select] = useState(0)
  const item = sectors[idx]
  return (
    <section id="industries" className="dark">
      <div className="wrap section">
        <Label>Industries</Label>
        <div className="sector">
          <div>
            <h2>
              Who we work with<em>.</em>
            </h2>
            <div className="picks">
              {sectors.map((sector, i) => (
                <button key={i} aria-pressed={idx === i} onClick={() => select(i)}>
                  {sector.name}
                  <ArrowRight />
                </button>
              ))}
            </div>
          </div>
          <div className="sector-art" aria-live="polite">
            <img loading="lazy" key={idx} src={'/art/' + item.art + '.webp'} alt="" />
            <div>
              <p>{settings['summary-' + item.slug]}</p>
              <a className="textlink" href={hrefFor(item)}>
                Explore {item.name.toLowerCase()} <ArrowUpRight size={17} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
function Process() {
  return (
    <section className="wrap section" id="process">
      <Label>How we work</Label>
      <h2>
        From first call to handover<em>.</em>
      </h2>
      <div className="steps">
        {processSteps.map(([title, text], i) => (
          <article key={title}>
            <div className="mono">0{i + 1}</div>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
function Pricing({ settings }) {
  return (
    <section className="wrap section" id="pricing">
      <Label>Pricing</Label>
      <h2>
        Know the cost up front<em>.</em>
      </h2>
      <p className="pricing-intro">
        The first 30-minute call is free. If you already know what you need, you can skip the paid review and
        ask for a fixed quote.
      </p>
      <div className="plans">
        {tiers.map((t, i) => (
          <article key={t.name}>
            <h3>{t.name}</h3>
            <p>{t.summary}</p>
            <div className="price">
              {i !== 0 && <small>From </small>}
              {money(settings[t.key])} <small>ex VAT</small>
            </div>
            <ul>
              {t.includes.map((str) => (
                <li key={str}>
                  <Check size={17} />
                  {str}
                </li>
              ))}
            </ul>
            <p className="scope">{t.scope}</p>
            <CallLink name={t.name} dark={i !== 1}>
              Discuss {i === 0 ? 'a review' : i === 1 ? 'automation' : 'a build'}
            </CallLink>
          </article>
        ))}
      </div>
      <p className="fine">
        One-off fees in euro, excluding VAT where applicable. Hosting, licences and third-party usage are
        separate. We agree a fixed quote before work begins.
      </p>
      <a className="textlink managed-link" href="/managed">
        Need ongoing help? Compare monthly services <ArrowRight size={17} />
      </a>
    </section>
  )
}
function FAQ({ settings }) {
  return (
    <section className="wrap section" id="faq">
      <Label>FAQs</Label>
      <div className="section-grid">
        <div>
          <h2>
            Questions<em>?</em>
          </h2>
          <a href="/contact" className="textlink">
            Ask us directly <ArrowUpRight size={17} />
          </a>
        </div>
        <div className="list faq">
          {answerFields.map(([key, q]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus size={20} />
              </summary>
              <p>{settings[key]}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
function NextStep() {
  return (
    <div className="next">
      <div className="wrap">
        <h2>Let’s talk about your business.</h2>
        <div className="actions">
          <CallLink dark />
          <a className="textlink" href="/contact">
            Send a message <MoveUpRight size={17} />
          </a>
        </div>
      </div>
    </div>
  )
}
function Contacts({ s }) {
  return (
    <>
      {s.email && <a href={'mailto:' + s.email}>{s.email}</a>}
      {s.phone && <a href={'tel:' + s.phone}>{s.phone}</a>}
    </>
  )
}
function Company({ s }) {
  return (
    <>
      {[
        s.legalName,
        s.registrationNumber && 'Registered in Ireland · No. ' + s.registrationNumber,
        s.vatNumber && 'VAT ' + s.vatNumber,
        s.address,
      ]
        .filter(Boolean)
        .map((text, i) => (
          <div key={i}>{text}</div>
        ))}
    </>
  )
}
function Footer({ settings: s }) {
  return (
    <footer className="wrap">
      <div className="sitemap">
        <div>
          <Brand />
          <p>
            AI &amp; software consultancy
            <br />
            Ireland
          </p>
          <Contacts s={s} />
        </div>
        <div>
          <span className="mono">Services</span>
          <a href="/managed">Managed service</a>
          {services.map((item) => (
            <a href={hrefFor(item)} key={item.slug}>
              {item.name}
            </a>
          ))}
        </div>
        <div>
          <span className="mono">Industries</span>
          {sectors.map((item) => (
            <a href={hrefFor(item)} key={item.slug}>
              {item.name}
            </a>
          ))}
        </div>
        <div>
          <span className="mono">Foldline</span>
          <a href="/about">About us</a>
          <a href="/#process">How we work</a>
          <a href="/demo">Try the demo</a>
          <a href="/blog">AI blog</a>
          <a href="/#pricing">Pricing</a>
          <a href="/#faq">FAQs</a>
          <a href="/contact">Contact</a>
        </div>
      </div>
      <div className="footline">
        <div>
          © {new Date().getFullYear()} Foldline <Company s={s} />
        </div>
        <a href="/privacy">Privacy</a>
        <a href="/admin">Team sign in</a>
      </div>
    </footer>
  )
}
function Example({ item, settings }) {
  const parent = services.includes(item) ? 'Services' : 'Industries'
  const plan = tiers[item.tier]
  return (
    <>
      <section className="wrap detail-hero">
        <div>
          <a className="textlink" href={'/#' + parent.toLowerCase()}>
            <ArrowLeft size={17} />
            {parent}
          </a>
          <h1>
            {item.name}
            <em>.</em>
          </h1>
          <p>{settings['summary-' + item.slug]}</p>
          <div className="detail-actions">
            <CallLink name={item.name} />
            <a
              className="textlink"
              href={
                '/demo?example=' +
                ({
                  'field-services': 'job',
                  'professional-services': 'order',
                  'ai-implementation': 'order',
                  'custom-software': 'job',
                  'systems-integration': 'order',
                }[item.slug] || 'delivery')
              }
            >
              Try a worked example <ArrowRight size={16} />
            </a>
          </div>
        </div>
        <img src={'/art/' + item.art + '.webp'} alt="" />
      </section>
      <section className="wrap section">
        <Label>Example project</Label>
        <div className="section-grid">
          <div>
            <h2>{item.example}</h2>
          </div>
          <div className="example">
            {item.steps.map((t, i) => (
              <p key={i}>
                <span className="mono">0{i + 1}</span>
                {t}
              </p>
            ))}
            <h3>How to measure it</h3>
            <p>{item.outcome}</p>
            <a className="textlink" href="/#pricing">
              {plan.name} · {item.tier > 0 ? 'from ' : ''}
              {money(settings[plan.key])} ex VAT <ArrowRight size={17} />
            </a>
          </div>
        </div>
      </section>
    </>
  )
}
function About({ settings }) {
  return (
    <>
      <section className="wrap detail-hero">
        <div>
          <Label>About Foldline</Label>
          <h1>
            Built in Ireland<em>.</em>
          </h1>
          <p>{settings.about}</p>
          <a className="button black" href="/contact">
            Get in touch <ArrowUpRight size={18} />
          </a>
        </div>
        <img alt="" src="/art/12.webp" />
      </section>
      <Process />
    </>
  )
}
function Privacy({ s }) {
  return (
    <article className="wrap legal">
      <Label>Foldline</Label>
      <h1>
        Privacy notice<em>.</em>
      </h1>
      <Company s={s} />
      <h2>Your enquiry</h2>
      <p>
        {s.legalName || 'Foldline'} uses your contact details, project information, messages and chosen
        appointment to answer your questions and take steps towards a possible contract. We record when you
        acknowledge this notice. We do not add you to marketing lists.
      </p>
      <h2>Business introductions and appointments</h2>
      <p>
        We use company information from the Companies Registration Office to identify Irish organisations that
        may benefit from our work. We rank companies by business activity and filing information for staff
        review. This does not sign anyone up for marketing.
      </p>
      <p>
        If you ask us to arrange a call or agree to an introduction, we can record your business contact
        details, the source of the request and your appointment. A booking link may connect your enquiry with
        that company record. We use this information to respond to you and, in our legitimate interest, to
        manage business relationships. Tell us if you object or want contact to stop. We keep a limited record
        to respect your preference.
      </p>
      <h2>Who has access?</h2>
      <p>
        The team handling enquiries can access your record, including internal notes. Hosting and
        communications providers may process information to deliver the service. We use a private link to give
        you access to your conversation. Anyone with the link can read and reply and can move or cancel a
        future call. Keep it safe. Avoid sending sensitive or confidential records.
      </p>
      <h2>Storage and security</h2>
      <p>
        We keep enquiry information for follow-up and review closed records for deletion within 12 months. A
        customer relationship may require separate retention for contracts and legal obligations. We use an
        essential session cookie for team access and short-lived network address records to prevent abuse, in
        our legitimate interest in securing the site. We use no advertising trackers.
      </p>
      <h2>Your rights</h2>
      <p>
        You may request access, correction, erasure, restriction or portability where applicable, or object to
        processing based on legitimate interests. Contact us through your private thread or{' '}
        <a href="/contact">send a message</a>. You can also lodge a complaint with Ireland’s{' '}
        <a href="https://www.dataprotection.ie/">Data Protection Commission</a>.
      </p>
      <Contacts s={s} />
    </article>
  )
}
export function PublicSite({ path, search, settings: s }) {
  const posts = s.posts || []
  const post = posts.find((p) => path === '/blog/' + p.slug)
  const item = entries.find((x) => hrefFor(x) === path)
  const contact = ['/book', '/contact'].includes(path)
  useEffect(() => {
    if (location.hash)
      requestAnimationFrame(() =>
        document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }),
      )
  }, [])
  return (
    <div className="site">
      <a className="jump" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1}>
        {path === '/' ? (
          <>
            <Hero settings={s} />
            <DemoIntro />
            <Services settings={s} />
            <Industries settings={s} />
            <Process />
            <Pricing settings={s} />
            <FAQ settings={s} />
            <Journal posts={posts} />
          </>
        ) : path === '/managed' ? (
          <Managed />
        ) : path === '/demo' ? (
          <Demo settings={s} search={search} />
        ) : path === '/blog' ? (
          <Blog posts={posts} />
        ) : post ? (
          <Post post={post} posts={posts} />
        ) : item ? (
          <Example item={item} settings={s} />
        ) : path === '/about' ? (
          <About settings={s} />
        ) : path === '/privacy' ? (
          <Privacy s={s} />
        ) : contact ? (
          <Contact search={search} booking={path === '/book'} settings={s} />
        ) : (
          <div className="wrap legal">
            <h1>Page not found.</h1>
            <a href="/">Return home</a>
          </div>
        )}
        {!contact && path !== '/privacy' && <NextStep />}
      </main>
      <Footer settings={s} />
    </div>
  )
}
