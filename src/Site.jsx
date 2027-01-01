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
import { Decision, PriceChoice } from './Decisions'
import Brand from './Brand'
import { buyers } from './buyers'
import { services, sectors, tiers, processSteps, answerFields, networkFields } from './content'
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
const slides = [
  {
    art: 'scanner',
    label: 'Delivery docket',
    demo: 'delivery',
    alt: 'A sample docket for 10 of 12 packs and a draft invoice for €450.',
  },
  {
    art: 'clipboard',
    label: 'Job sheet',
    demo: 'job',
    alt: 'A job sheet for a Galway call-out, two hours of labour and parts.',
  },
  {
    art: 'inbox',
    label: 'Order email',
    demo: 'order',
    alt: 'An order for Thursday with a question about the pack size.',
  },
]
function Gallery({ index, setIndex }) {
  const slide = slides[index]
  const x = useRef(null)
  const step = (delta) => setIndex((n) => (n + delta + slides.length) % slides.length)
  return (
    <figure
      className="gallery"
      aria-label="Interactive examples"
      onTouchStart={(e) => {
        x.current = e.touches[0].clientX
      }}
      onTouchEnd={(e) => {
        const distance = e.changedTouches[0].clientX - x.current
        if (Math.abs(distance) > 55) step(distance > 0 ? -1 : 1)
      }}
    >
      <div className="plate">
        <img
          key={slide.art}
          className={'sculpture study-' + slide.art}
          src={'/art/' + slide.art + '.webp'}
          width="1200"
          height="1200"
          fetchPriority="high"
          alt={slide.alt}
        />
      </div>
      <figcaption>
        <span aria-live="polite" aria-atomic="true">
          <a
            className="mono"
            href={'/demo?example=' + slide.demo}
            aria-label={'Try the ' + slide.label.toLowerCase() + ' example'}
          >
            <span>0{index + 1} / 03</span> <i /> {slide.label} <ArrowUpRight size={15} />
          </a>
        </span>
        <span className="switches">
          <button aria-label="Previous example" onClick={() => step(-1)}>
            <ArrowLeft size={17} />
          </button>
          <button aria-label="Next example" onClick={() => step(1)}>
            <ArrowRight size={17} />
          </button>
        </span>
      </figcaption>
    </figure>
  )
}
const workplaces = (s) => [...new Set(networkFields.map(([key]) => s[key]).filter(Boolean))]
function Network({ settings }) {
  const names = workplaces(settings)
  if (!names.length) return null
  return (
    <aside className="experience" aria-label="Engineering experience">
      <div className="wrap">
        <div className="origins">
          <p>
            Engineers in our network
            <br /> have worked at
          </p>
        </div>
        <ul>
          {names.map((name) => (
            <li key={name} data-employer={name}>
              {name}
            </li>
          ))}
        </ul>
        <a href="/about#team">
          How we staff projects <ArrowUpRight size={16} />
        </a>
      </div>
    </aside>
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
function Hero({ settings }) {
  const [index, setIndex] = useState(0)
  const { headline, intro, availability } = settings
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
                Less retyping. <br /> More time for <br /> your team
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
            <a className="button orange" href={'/demo?example=' + slides[index].demo}>
              Try the demo <Play size={16} fill="currentColor" />
            </a>
            <a className="button outline" href="/book">
              Book a free call <ArrowUpRight size={18} />
            </a>
          </div>
          <div className="micro">
            Fictional jobs · No sign-up · <a href="/#pricing">See fees</a>
          </div>
        </div>
        <Gallery index={index} setIndex={setIndex} />
      </section>
      <div className="terms-line">
        <div className="wrap">
          <a href="/book">
            Free first call <b>30 minutes</b>
          </a>
          <a href="/#pricing">
            One task from <b>{money(settings.automationPrice)} ex VAT</b>
          </a>
          <a href="/about#team">
            Before you sign <b>Meet the team ↗</b>
          </a>
        </div>
      </div>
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
      <PriceChoice settings={settings} tiers={tiers} />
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
function NextStep({ item, path }) {
  const prompt =
    {
      'workflow-automation': 'Which details do you type twice?',
      'custom-software': 'Who needs to see each job?',
      'ai-implementation': 'What should always go to a person?',
      'systems-integration': 'Which two tools need to talk?',
      logistics: 'What holds up billing in your depot?',
      'field-services': 'What needs checking after a visit?',
      'professional-services': 'Where do new files stall?',
    }[item?.slug] ||
    {
      '/demo': 'Try this with your own process.',
      '/about': 'Meet the person responsible.',
      '/managed': 'Choose one process to monitor.',
      '/': 'Where does the paperwork pile up?',
    }[path]
  if (!prompt) return null
  return (
    <div className="next">
      <div className="wrap">
        <h2>{prompt}</h2>
        <div className="actions">
          <CallLink name={item?.name} dark />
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
function BuyerAnswer({ item, settings }) {
  const guide = buyers[item.slug]
  const article = settings.posts.find((post) => post.slug === guide.article)
  const price = money(settings[tiers[item.tier].key])
  const scope = [
    'A Foldline workflow review costs ' + price + ' ex VAT.',
    'Foldline automates a single task from ' + price + ' ex VAT.',
    'A custom software project with Foldline starts at ' + price + ' ex VAT.',
  ]
  return (
    <section className="wrap section buyer-guide">
      <Label>Before you commit</Label>
      <div className="section-grid">
        <h2>
          {guide.question.slice(0, -1)}
          <em>?</em>
        </h2>
        <div>
          <h3>{guide.test}</h3>
          <p>{guide.answer}</p>
          <a className="textlink" href={guide.link}>
            {guide.action} <ArrowRight size={17} />
          </a>
          <h3>Project cost</h3>
          <p>
            <strong>{scope[item.tier]}</strong> {guide.scope}
          </p>
          {article && (
            <div className="read-next">
              <span className="mono">Related reading</span>
              <a href={'/blog/' + article.slug}>
                {article.title} <ArrowUpRight size={18} />
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
function Example({ item, settings }) {
  const plan = tiers[item.tier]
  return (
    <>
      <Decision item={item} settings={settings} plan={plan} />
      <section className={'wrap section story-steps steps-' + item.slug}>
        <Label>{services.includes(item) ? 'How it works' : 'Day-to-day work'}</Label>
        <div className="section-grid">
          <div>
            <h2>{item.example}</h2>
            {['custom-software', 'field-services', 'professional-services'].includes(item.slug) && (
              <img loading="lazy" src={'/art/' + item.art + '.webp'} width="1200" height="1200" alt="" />
            )}
          </div>
          <div className="example">
            {item.steps.map((t, i) => (
              <p key={i}>
                <span className="mono">
                  {{
                    'custom-software': ['Office', 'Site', 'Return'],
                    logistics: ['Order', 'Proof', 'Bill'],
                    'systems-integration': ['Match', 'Check', 'Confirm'],
                    'professional-services': ['Enquiry', 'Review', 'Accept'],
                    'field-services': ['Plan', 'Visit', 'Sign off'],
                  }[item.slug]?.[i] || '0' + (i + 1)}
                </span>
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
      {item.slug === 'systems-integration' && <Tools />}
      <BuyerAnswer item={item} settings={settings} />
    </>
  )
}
function About({ settings }) {
  const firms = workplaces(settings)
  const names = new Intl.ListFormat('en-IE').format(firms)
  return (
    <>
      <section className="wrap detail-hero">
        <div>
          <Label>About Foldline</Label>
          <h1>
            Who you’ll work with<em>.</em>
          </h1>
          <p>{settings.about}</p>
          <a className="button black" href="/contact">
            Get in touch <ArrowUpRight size={18} />
          </a>
        </div>
        <img alt="" src="/art/emblem.webp" width="1200" height="1200" />
      </section>
      <section id="team" className="wrap section team-section">
        <Label>Project team</Label>
        <div className="section-grid">
          <div>
            <h2>
              One person to call<em>.</em>
            </h2>
            <p className="lead">
              Before you sign, we’ll name the person responsible for delivery and introduce the engineers
              proposed for your project.
            </p>
            <a className="textlink" href="/book">
              Arrange an introduction <ArrowUpRight size={17} />
            </a>
          </div>
          <div className="team-details">
            {settings['network-lead'] && settings['network-bio'] && (
              <div>
                <h3>{settings['network-lead']}</h3>
                <p>{settings['network-bio']}</p>
              </div>
            )}
            {names && (
              <div>
                <h3>Independent engineering network</h3>
                <p>
                  Engineers with experience at {names} have offered to work on Foldline projects in a personal
                  capacity. Their involvement depends on the work and their availability. These companies have
                  no role in the project and do not endorse Foldline.
                </p>
              </div>
            )}
            <div>
              <h3>Who can see your data?</h3>
              <p>
                We start with sample records. Before anyone works with live data, we agree who needs access,
                where they work, what they can see and when we’ll remove access.
              </p>
            </div>
            <div>
              <h3>What goes in the quote?</h3>
              <p>
                You get the fee, software costs, milestones and a list of checks your team can run before
                accepting the work. We agree any extra cost with you in writing.
              </p>
              <a className="textlink" href="/#pricing">
                See project prices <ArrowRight size={17} />
              </a>
            </div>
          </div>
        </div>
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
            <Pricing settings={s} />
            <Industries settings={s} />
            <Process />
            <Network settings={s} />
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
        {!contact && path !== '/privacy' && <NextStep item={item} path={path} />}
      </main>
      <Footer settings={s} />
    </div>
  )
}
