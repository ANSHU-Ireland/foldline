import { desks } from './deskRules.js'
import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  Clock,
  CalendarPlus,
  Check,
  Phone,
  ChevronDown,
  LockKeyhole,
} from 'lucide-react'
import { services, sectors, tiers } from './content'
import { saveAppointment } from './calendar'
import './contact.css'

const fmt = (slot, options) =>
  new Date(slot).toLocaleString('en-IE', { ...options, timeZone: 'Europe/Dublin' })
const time = (slot) => fmt(slot, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const day = (slot) => fmt(slot, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const fullDate = (slot) => day(slot) + ' · ' + time(slot)
const topics = [
  ...new Set([...services, ...tiers, ...sectors].map((t) => t.name)),
  'Managed Core',
  'Managed Scale',
  'Managed Partner',
  'Managed service',
]
const blank = {
  service: '',
  name: '',
  company: '',
  phone: '',
  email: '',
  message: '',
  budget: '',
  consent: false,
}

// Give the server one random key for an identical retry, including when a
// response is lost after the enquiry was committed. No form data is stored.
function requestKey() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 15) | 64
  b[8] = (b[8] & 63) | 128
  return [...b]
    .map((n, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + n.toString(16).padStart(2, '0'))
    .join('')
}

function Dates({ slots, select, previous, alternative }) {
  const dates = [...new Set(slots.map((s) => s.slice(0, 10)))]
  const [index, setIndex] = useState(() => Math.max(0, dates.indexOf(previous.slice(0, 10))))
  const offset = index - (index % 5)
  const active = dates[index]
  if (!active)
    return (
      <p>
        There are no free times in the next three weeks.{' '}
        <a className="textlink" href={alternative}>
          Send us a message instead.
        </a>
      </p>
    )
  return (
    <>
      <div className="picker-nav">
        <h2>Choose a day</h2>
        <span className="switches">
          <button disabled={!offset} aria-label="Earlier dates" onClick={() => setIndex(offset - 5)}>
            <ChevronLeft size={17} />
          </button>
          <button
            disabled={offset + 5 >= dates.length}
            aria-label="Later dates"
            onClick={() => setIndex(offset + 5)}
          >
            <ChevronRight size={17} />
          </button>
        </span>
      </div>
      <div className="dates" role="group" aria-label="Available days">
        {dates.slice(offset, offset + 5).map((d, i) => (
          <button
            key={d}
            aria-label={day(d)}
            aria-pressed={d === active}
            onClick={() => setIndex(i + offset)}
          >
            {fmt(d, { weekday: 'short' })}
            <strong>{fmt(d, { day: 'numeric' })}</strong>
            {fmt(d, { month: 'short' })}
          </button>
        ))}
      </div>
      <h2>Choose a time</h2>
      <p className="fine" aria-live="polite">
        {day(active)} · Irish time
      </p>
      <div className="slots" role="group" aria-label={'Irish time, ' + day(active)}>
        {slots
          .filter((s) => s.startsWith(active))
          .map((slot) => (
            <button key={slot} onClick={() => select(slot)}>
              {time(slot)}
            </button>
          ))}
      </div>
      <p className="fine c-tip">You’ll enter your details next. The time is yours once you confirm.</p>
    </>
  )
}

function Receipt({ result: { id, token, slot } }) {
  const link = location.origin + '/client#' + token
  const [copied, set] = useState(false)
  const [fallback, show] = useState(false)
  const heading = useRef(null)
  useEffect(() => {
    document.title = (slot ? 'Call booked' : 'Message received') + ' — Foldline'
    heading.current.focus()
  }, [slot])
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      set(true)
    } catch {
      show(true)
    }
  }
  return (
    <section className="wrap receipt">
      <div className="label mono">Enquiry #{id}</div>
      <h1 ref={heading} tabIndex={-1}>
        {slot ? 'Call booked' : 'Message received'}
        <em>.</em>
      </h1>
      {slot && (
        <>
          <h2>{fullDate(slot)} (Irish time)</h2>
          <p>
            We’ll ring the number you gave us. Allow half an hour. Use your private link to change the time or
            cancel before the call starts.
          </p>
          <button className="textlink" onClick={() => saveAppointment(slot)}>
            <CalendarPlus size={18} /> Add to calendar
          </button>
        </>
      )}
      <div className="thread">
        <h2>Save your private link</h2>
        <p>
          Come back here to read our reply or send another message. We don’t send an automatic email. Keep
          this link private as anyone with it can access your enquiry{slot ? ' and manage your call' : ''}.
        </p>
        {fallback && (
          <label>
            Copy this address and save it somewhere safe
            <input
              readOnly
              value={link}
              aria-label="Your private link"
              autoFocus
              onFocus={(e) => e.target.select()}
            />
          </label>
        )}
        <div className="actions">
          <button className="button black" onClick={copy} aria-live="polite">
            {copied ? (
              <>
                <Check size={18} />
                Link copied
              </>
            ) : (
              <>
                <Copy size={17} />
                Copy private link
              </>
            )}
          </button>
          <a className="textlink" href={'/client#' + token}>
            Open conversation <ArrowRight size={17} />
          </a>
        </div>
      </div>
    </section>
  )
}

function validate(data, booking) {
  const errors = {}
  if (!data.name.trim()) errors.name = 'Enter your name.'
  const email = data.email.trim()
  if (!/^[a-z0-9_+'!$.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email) || email.includes('..'))
    errors.email = 'Enter an email address such as name@company.ie.'
  const phone = data.phone.trim()
  if ((booking || phone) && (!/^[+0-9(). -]+$/.test(phone) || phone.replace(/\D/g, '').length < 7))
    errors.phone = 'Enter a phone number with at least seven digits.'
  if (!data.message.trim()) errors.message = 'Tell us about one job you’d like to make easier.'
  if (!data.consent) errors.consent = 'Please read the privacy notice and tick the box to continue.'
  return errors
}

export default function Contact({ booking: initial, settings, search }) {
  const [booking, setBooking] = useState(initial)
  // Booking references never enter query strings, referrers or page analytics.
  const [invite, setInvite] = useState('')
  useEffect(() => {
    setInvite(location.hash.match(/^#invite=([a-zA-Z0-9_-]{43})$/)?.[1] || '')
  }, [])
  const [slot, pick] = useState('')
  const [previous, remember] = useState('')
  const [slots, update] = useState(null)
  const [retry, refresh] = useState(0)
  const [busy, working] = useState(false)
  const [error, warn] = useState('')
  const [invalid, mark] = useState({})
  const [result, confirm] = useState(null)
  const [extra, reveal] = useState(false)
  const attempt = useRef(null)
  const pending = useRef(false)
  const sheet = useRef(null)
  const stepped = useRef(false)
  const key = new URLSearchParams(search).get('demo')
  const demo = Object.hasOwn(desks, key) ? desks[key] : null
  const [form, setForm] = useState(() => {
    const service = new URLSearchParams(search).get('service')
    const oldTopics = {
      'Repetitive admin': 'Workflow automation',
      'AI for everyday tasks': 'AI implementation',
      'Connecting your tools': 'Systems integration',
    }
    const topic = Object.hasOwn(oldTopics, service) ? oldTopics[service] : service
    return { ...blank, message: demo?.message || '', service: topics.includes(topic) ? topic : '' }
  })
  const choosing = booking && !slot
  const alternative =
    (booking ? '/contact' : '/book') +
    (form.service ? '?service=' + encodeURIComponent(form.service) : '') +
    (demo && form.service === demo.service && form.message === demo.message ? '&demo=' + key : '')
  useEffect(() => {
    if (!choosing || result) return
    let disposed = false
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 12000)
    update(null)
    fetch('/api/slots', { cache: 'no-store', signal: controller.signal })
      .then(async (r) => (r.ok ? (await r.json()).slots : false))
      .then((list) => {
        if (!disposed) update(Array.isArray(list) ? list : false)
      })
      .catch(() => {
        if (!disposed) update(false)
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      disposed = true
      clearTimeout(timeout)
      controller.abort()
    }
  }, [choosing, result, retry])

  // Only an in-page change of contact method keeps the draft. No local or
  // session storage, and no contact details in URLs or browser history.
  useEffect(() => {
    if (result) return
    function swap(event) {
      const a = event.target.closest('a')
      if (
        !a ||
        a.origin !== location.origin ||
        !['/book', '/contact'].includes(a.pathname) ||
        a.target ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return
      event.preventDefault()
      if (pending.current) return
      const next = a.pathname === '/book'
      if (next === booking) {
        sheet.current?.focus()
        return
      }
      locationFor(next)
    }
    function locationFor(next) {
      history.replaceState(null, '', alternative + (invite ? '#invite=' + invite : ''))
      document.title = (next ? 'Book a free call' : 'Contact') + ' — Foldline'
      setBooking(next)
      if ((!next && form.phone) || form.company || form.budget) reveal(true)
      warn('')
      mark({})
      setForm((f) => ({ ...f, consent: false }))
      stepped.current = false
      window.scrollTo({ top: 0, behavior: 'instant' })
      requestAnimationFrame(() => document.querySelector('.contact-intro h1')?.focus({ preventScroll: true }))
    }
    document.addEventListener('click', swap)
    return () => document.removeEventListener('click', swap)
  }, [result, booking, alternative, form.phone, form.company, form.budget])
  useEffect(() => {
    if (stepped.current && !result) {
      sheet.current?.focus({ preventScroll: true })
      sheet.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
  }, [slot, result])

  function field(key) {
    return {
      name: key,
      value: form[key],
      onChange: (e) => edit(key, e.target.value),
      'aria-invalid': Boolean(invalid[key]),
      'aria-describedby': invalid[key] ? 'help-' + key : undefined,
    }
  }
  function edit(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
    mark((m) => ({ ...m, [key]: '' }))
  }
  function hint(key) {
    return (
      invalid[key] && (
        <span className="c-hint" id={'help-' + key}>
          {invalid[key]}
        </span>
      )
    )
  }
  function select(value) {
    stepped.current = true
    warn('')
    mark({})
    if (value) remember(value)
    pick(value)
  }
  async function submit(e) {
    e.preventDefault()
    if (pending.current) return
    const errors = validate(form, booking)
    mark(errors)
    warn('')
    if (Object.keys(errors).length) {
      if (!booking && errors.phone) reveal(true)
      const target = e.currentTarget.elements.namedItem(Object.keys(errors)[0])
      requestAnimationFrame(() => {
        target.focus({ preventScroll: true })
        target.scrollIntoView({ block: 'center', behavior: 'instant' })
      })
      return
    }
    pending.current = true
    working(true)
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 20000)
    try {
      const payload = JSON.stringify({
        ...form,
        slot: booking ? slot : '',
        ...(invite && booking && { invite }),
      })
      if (attempt.current?.payload !== payload) attempt.current = { payload, key: requestKey() }
      const response = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': attempt.current.key },
        body: payload,
        signal: controller.signal,
      })
      const body = await response.json()
      if (!response.ok) {
        if (response.status === 409 && booking) {
          select('')
          update(null)
        }
        warn(body.error || 'Please check your details.')
        return
      }
      if (!body.token || !body.id) throw new Error('incomplete')
      // Refreshing or bookmarking the receipt reopens this conversation.
      history.replaceState(null, '', '/client/#' + body.token)
      attempt.current = null
      setForm(blank)
      confirm(body)
    } catch {
      warn(
        'We couldn’t confirm receipt. Check your connection and submit again with the same details to avoid a duplicate.',
      )
    } finally {
      clearTimeout(timeout)
      pending.current = false
      working(false)
    }
  }
  if (result) return <Receipt result={result} />
  const phone = (
    <label>
      Phone {booking ? 'number' : '(optional)'}
      <input type="tel" autoComplete="tel" required={booking} maxLength={32} {...field('phone')} />
      {hint('phone')}
    </label>
  )
  return (
    <section className="wrap contact">
      <div className="contact-intro">
        <div className="label mono">{booking ? 'Free consultation' : 'Get in touch'}</div>
        <h1 tabIndex={-1}>
          {booking ? 'Book a call' : 'Send a message'}
          <em>.</em>
        </h1>
        {booking ? (
          <>
            <p>
              We’ll ring you at the time you choose. Describe one job, the tools you use and where it gets
              stuck. We’ll check whether a setting in your existing software could fix it. There’s no
              obligation to buy.
            </p>
            <div className="call-type">
              <Clock size={17} />
              30 minutes <Phone size={17} /> Phone call
            </div>
          </>
        ) : (
          <p>
            Tell us what’s taking up time in your business. You’ll get a private link to read our reply and
            ask more questions. Save that link when it appears. Leave customer names and private documents out
            of your message.
          </p>
        )}
        <a className="textlink" href={alternative}>
          {booking ? 'Prefer to send a message?' : 'Prefer a free call?'} <ArrowRight size={17} />
        </a>
        {invite && booking && (
          <p className="fine">
            Use the email agreed with our team. This booking will be linked to your company’s request.{' '}
            <button
              className="textlink"
              onClick={() => {
                setInvite('')
                history.replaceState(null, '', location.pathname + location.search)
                warn('')
              }}
            >
              Book separately
            </button>
          </p>
        )}
        <div className="contact-methods">
          {settings.email && <a href={'mailto:' + settings.email}>{settings.email}</a>}
          {settings.phone && <a href={'tel:' + settings.phone}>{settings.phone}</a>}
        </div>
      </div>
      <div
        className="sheet"
        ref={sheet}
        tabIndex={-1}
        role="region"
        aria-label={choosing ? 'Choose a call time' : 'Your details'}
      >
        {booking && (
          <div className="c-step mono">
            Step {choosing ? '1' : '2'} of 2 · {choosing ? 'Pick a time' : 'Your details'}
          </div>
        )}
        {choosing ? (
          <>
            {error && <p role="alert">{error} Your details are still here.</p>}
            {slots === null ? (
              <p role="status">Checking availability…</p>
            ) : slots === false ? (
              <p role="alert">
                Couldn’t load the calendar.{' '}
                <button className="textlink" onClick={() => refresh(retry + 1)}>
                  Try again
                </button>
              </p>
            ) : (
              <Dates slots={slots} previous={previous} select={select} alternative={alternative} />
            )}
          </>
        ) : (
          <form method="post" action="/api/enquiries" noValidate onSubmit={submit}>
            {booking && (
              <div className="chosen">
                <h2>{fullDate(slot)} (Irish time)</h2>
                <button type="button" className="textlink" disabled={busy} onClick={() => select('')}>
                  <ArrowLeft size={16} />
                  Change time
                </button>
              </div>
            )}
            <fieldset disabled={busy}>
              <div className="fields">
                <label>
                  Your name
                  <input autoComplete="name" required maxLength={100} {...field('name')} />
                  {hint('name')}
                </label>
                <label>
                  Email address
                  <input type="email" autoComplete="email" required maxLength={254} {...field('email')} />
                  {hint('email')}
                </label>
                {booking && phone}
              </div>
              <label>
                What can we help with?
                <textarea
                  rows="3"
                  placeholder="For example, we type up every delivery docket twice."
                  required
                  maxLength={4000}
                  {...field('message')}
                />
                {hint('message')}
              </label>
              <p className="fine">
                {demo && 'Edit the suggested question to suit your business. '}Leave out names of customers
                and confidential details.
              </p>
              <details open={extra} onToggle={(e) => reveal(e.currentTarget.open)}>
                <summary>
                  {form.service
                    ? 'Topic · ' + form.service
                    : form.company || form.budget || (!booking && form.phone)
                      ? 'Review extra details'
                      : 'Add more details (optional)'}
                  <ChevronDown size={18} />
                </summary>
                <div className="fields">
                  {!booking && phone}
                  <label>
                    Company (optional)
                    <input autoComplete="organization" maxLength={160} {...field('company')} />
                  </label>
                  <label>
                    Area of interest
                    <select {...field('service')}>
                      <option value="">Not sure yet</option>
                      {topics.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Budget (optional)
                    <select {...field('budget')}>
                      <option value="">Undecided</option>
                      {['Under €2,000', '€2,000 – €5,000', '€5,000 – €10,000', 'Over €10,000'].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </details>
              <label className="consent">
                <input
                  type="checkbox"
                  name="consent"
                  required
                  checked={form.consent}
                  aria-invalid={Boolean(invalid.consent)}
                  aria-describedby={invalid.consent ? 'help-consent' : undefined}
                  onChange={(e) => edit('consent', e.target.checked)}
                />
                <span>
                  I’ve read the{' '}
                  <a href="/privacy" target="_blank" rel="noreferrer">
                    privacy notice
                  </a>{' '}
                  and agree to be contacted about this enquiry.{hint('consent')}
                </span>
              </label>
            </fieldset>
            {error && <p role="alert">{error}</p>}
            <button type="submit" className="button black" disabled={busy}>
              {busy ? 'Submitting…' : booking ? 'Confirm booking' : 'Send message'}
              <ArrowRight size={18} />
            </button>
            <p className="fine c-privacy">
              <LockKeyhole size={15} />
              Save your private link on the next page. There’s no automatic email.
            </p>
          </form>
        )}
      </div>
    </section>
  )
}
