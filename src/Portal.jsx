import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  Inbox,
  Newspaper,
  ChartNoAxesCombined,
  LockKeyhole,
  LogOut,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings2,
  Trash2,
  X,
} from 'lucide-react'
import Sales from './Sales'
import RepPortal from './RepPortal'
import BlogEditor from './BlogEditor'
import Brand from './Brand'
import { copyGroups, optionalCopy } from './content'
import { saveAppointment } from './calendar'
import './portal.css'

const statuses = ['New', 'Contacted', 'In progress', 'Won', 'Closed']
const adminPath = '/api/admin/enquiries'
const dateFormat = (options) => new Intl.DateTimeFormat('en-IE', { timeZone: 'Europe/Dublin', ...options })
const dateTime = dateFormat({
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const shortDate = dateFormat({ day: 'numeric', month: 'short' })
const longDate = dateFormat({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const callTime = dateFormat({ hour: '2-digit', minute: '2-digit' })
const dublinDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Dublin' }).format
const slotLabel = (slot) => longDate.format(new Date(slot)) + ' · ' + callTime.format(new Date(slot))
const linkFor = (token) => window.location.origin + '/client#' + token
const due = (e) => Boolean(e.followUp && e.followUp <= dublinDay(new Date()))

// Only export lead data. Never include private messages, notes or access links.
function exportLeads(enquiries) {
  function csvCell(value) {
    const text = String(value ?? '')
      .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ')
      .trim()
    // Quoting alone doesn't prevent spreadsheets from executing a formula.
    const prefix = /^[=+@-]/.test(text.normalize('NFKC').trimStart()) ? "'" : ''
    return '"' + prefix + text.replaceAll('"', '""') + '"'
  }
  const rows = [
    [
      'Enquiry ID',
      'Created (UTC)',
      'Name',
      'Company',
      'Email',
      'Phone',
      'Service',
      'Budget',
      'Status',
      'Owner',
      'Follow-up date',
      'Call (UTC)',
    ],
    ...enquiries.map((e) => [
      e.id,
      e.createdAt,
      e.name,
      e.company,
      e.email,
      e.phone,
      e.service,
      e.budget,
      e.status,
      e.owner,
      e.followUp,
      e.slot,
    ]),
  ]
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
  const file = new Blob(['\ufeff', csv, '\r\n'], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = 'Foldline-enquiries-' + dublinDay(new Date()) + '.csv'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

async function request(path, method = 'GET', body, token) {
  const headers = {}
  if (body) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = 'Bearer ' + token
  const response = await fetch(path, { method, headers, body: JSON.stringify(body), cache: 'no-store' })
  const result = await response.json().catch(() => null)
  if (response.status === 401 && path.startsWith('/api/admin/') && !path.endsWith('/login')) {
    window.dispatchEvent(new Event('sessionexpired'))
  }
  if (!response.ok || !result) {
    throw Object.assign(
      new Error(result?.error || 'Could not reach Foldline. Check your connection and try again.'),
      { status: response.status },
    )
  }
  return result
}

// Discard late refreshes when a mutation, newer refresh or unmount superseded them.
function useData(path, token, live = false) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const version = useRef(0)
  const replace = useCallback((next) => {
    version.current++
    setBusy(false)
    setError('')
    setData(next)
  }, [])
  const refresh = useCallback(async () => {
    if (!path) return
    const id = ++version.current
    setBusy(true)
    try {
      const result = await request(path, 'GET', undefined, token)
      if (id === version.current) replace(result)
    } catch (e) {
      if (id === version.current) {
        if (e.status === 401) setData(null)
        setError(e.message)
        setBusy(false)
      }
    }
  }, [path, token, replace])
  useEffect(() => {
    refresh()
    const poll = () => {
      if (!document.hidden) refresh()
    }
    const timer = live && setInterval(poll, 30000)
    if (live) document.addEventListener('visibilitychange', poll)
    return () => {
      version.current++
      clearInterval(timer)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [refresh, live])
  return { data, error, busy, refresh, replace }
}

function useTask() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(fn) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

function Problem({ message }) {
  return message ? (
    <p className="p-error" role="alert">
      {message}
    </p>
  ) : null
}

function ConfirmAction({ title, description, onConfirm, disabled, children, className }) {
  const ref = useRef(null)
  return (
    <>
      <button className={className} disabled={disabled} onClick={() => ref.current.showModal()}>
        {children}
      </button>
      <dialog ref={ref} aria-label={title} className="p-dialog">
        <h2>{title}</h2>
        <p>{description}</p>
        <div className="p-row">
          <button className="p-text" onClick={() => ref.current.close()}>
            Cancel
          </button>
          <button
            className="p-button"
            onClick={() => {
              ref.current.close()
              onConfirm()
            }}
          >
            {children}
          </button>
        </div>
      </dialog>
    </>
  )
}

function AppointmentFile({ slot }) {
  return Date.parse(slot) > Date.now() ? (
    <button className="p-button light p-file" onClick={() => saveAppointment(slot)}>
      <Download size={16} />
      Download calendar file
    </button>
  ) : null
}

function Refresh({ feed }) {
  return (
    <button className="p-button plain" disabled={feed.busy} onClick={feed.refresh}>
      <RefreshCw size={15} className={feed.busy ? 'spinning' : ''} />
      Refresh
    </button>
  )
}

function Loading({ feed, title = 'Unable to load this page' }) {
  return (
    <div className="p-empty">
      {feed.error ? (
        <>
          <h2>{title}</h2>
          <Problem message={feed.error} />
          <Refresh feed={feed} />
        </>
      ) : (
        <span role="status">Loading…</span>
      )}
    </div>
  )
}

function CopyLink({ url }) {
  const [copied, setCopied] = useState(false)
  const [fallback, setFallback] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 3500)
    return () => clearTimeout(timer)
  }, [copied])
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setFallback(true)
    }
  }
  return (
    <div className="p-copy">
      <button className="p-button light" onClick={copy} aria-live="polite">
        {copied ? (
          <>
            <Check size={16} />
            Link copied
          </>
        ) : (
          <>
            <Copy size={16} />
            Copy private link
          </>
        )}
      </button>
      {fallback && (
        <input aria-label="Private link" value={url} readOnly autoFocus onFocus={(e) => e.target.select()} />
      )}
    </div>
  )
}

// Keep unsent work scoped to this signed-in session and the correct enquiry.
function useDraft(drafts, key, initial) {
  const [draft, setDraft] = useState(() => drafts?.current.get(key))
  function change(text) {
    if (text === undefined) drafts?.current.delete(key)
    else drafts?.current.set(key, text)
    setDraft(text)
  }
  return [draft ?? initial, change]
}

function Thread({ enquiry, token, update, drafts }) {
  const [body, setBody] = useDraft(drafts, 'reply-' + enquiry.id, '')
  const { busy, error, run } = useTask()
  const messages = useRef(null)
  useEffect(() => {
    messages.current.scrollTop = messages.current.scrollHeight
  }, [enquiry.messages.length])
  function post(e) {
    e.preventDefault()
    if (!body.trim()) return
    run(async () => {
      const path = token ? '/api/client' : adminPath + '/' + enquiry.id
      update(await request(path + '/messages', 'POST', { body: body.trim() }, token))
      setBody(undefined)
    })
  }
  return (
    <div className="p-thread">
      <div className="p-messages" role="log" ref={messages} aria-label="Conversation">
        {enquiry.messages.map((m) => {
          const mine = m.author === (token ? 'client' : 'team')
          return (
            <article key={m.id} className={mine ? 'mine' : ''}>
              <div className="p-byline">
                <strong>{mine ? 'You' : m.author === 'team' ? 'Foldline' : enquiry.name}</strong>
                <time dateTime={m.createdAt}>{dateTime.format(new Date(m.createdAt))}</time>
              </div>
              <p>{m.body}</p>
            </article>
          )
        })}
      </div>
      <form onSubmit={post} className="p-reply">
        <textarea
          aria-label="Message"
          value={body}
          rows={3}
          maxLength={4000}
          required
          disabled={busy}
          placeholder={token ? 'Write a message to Foldline…' : 'Reply to this client…'}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) e.currentTarget.form.requestSubmit()
          }}
        />
        <div className="p-row">
          <small>
            {token ? 'Check here for replies.' : 'Clients read replies in their private conversation.'}
          </small>
          <button className="p-button" disabled={!body.trim() || busy}>
            <Send size={15} />
            {busy ? 'Sending…' : 'Send'}
          </button>
        </div>
        <Problem message={error} />
      </form>
    </div>
  )
}

function ClientAppointmentDialog({ current, cancel, close, save }) {
  const dialog = useRef(null)
  const choices = useData(cancel ? '' : '/api/slots')
  const [day, chooseDay] = useState('')
  const [time, chooseTime] = useState('')
  const { busy, error, run } = useTask()
  const slots = choices.data?.slots || []
  const dates = [...new Set(slots.map((s) => dublinDay(new Date(s))))]
  const times = day && slots.filter((s) => dublinDay(new Date(s)) === day)
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  function change() {
    run(async () => {
      try {
        await save(current, cancel ? null : time)
      } catch (e) {
        if (e.status === 409 && !cancel) {
          chooseDay('')
          chooseTime('')
          choices.refresh()
        }
        throw e
      }
    })
  }
  return (
    <dialog
      ref={dialog}
      className="p-dialog p-client-edit"
      aria-labelledby="call-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) close()
      }}
    >
      <h2 id="call-title">{cancel ? 'Cancel your call?' : 'Change your call time'}</h2>
      <p>Your current call</p>
      <strong>{slotLabel(current)} · Irish time</strong>
      {cancel ? (
        <p>We’ll release this time for someone else. Your messages and private link will still work.</p>
      ) : choices.busy ? (
        <p role="status">Checking availability…</p>
      ) : choices.error ? (
        <>
          <Problem message="We couldn’t check availability. Your current booking is still in place." />
          <Refresh feed={choices} />
        </>
      ) : !dates.length ? (
        <p>
          There are no other times in the next three weeks. Keep your call and send a message to discuss other
          dates.
        </p>
      ) : (
        <>
          <label>
            New day
            <select
              value={day}
              disabled={busy}
              onChange={(e) => {
                chooseDay(e.target.value)
                chooseTime('')
              }}
            >
              <option value="">Choose a day</option>
              {dates.map((d) => (
                <option key={d} value={d}>
                  {longDate.format(new Date(d))}
                </option>
              ))}
            </select>
          </label>
          <label>
            New time (Irish time)
            <select value={time} onChange={(e) => chooseTime(e.target.value)} disabled={busy || !day}>
              <option value="">Choose a time</option>
              {times &&
                times.map((s) => (
                  <option key={s} value={s}>
                    {callTime.format(new Date(s))}
                  </option>
                ))}
            </select>
          </label>
          <p>We’ll hold your current time until the new booking is confirmed. Allow half an hour.</p>
        </>
      )}
      <Problem message={error} />
      <div className="p-row">
        <button className="p-text" disabled={busy} onClick={close}>
          Keep current time
        </button>
        <button className="p-button" disabled={busy || (!cancel && !time)} onClick={change}>
          {busy ? 'Saving…' : cancel ? 'Confirm cancellation' : 'Confirm new time'}
        </button>
      </div>
    </dialog>
  )
}

function ClientAppointment({ feed, token }) {
  const e = feed.data
  const [edit, setEdit] = useState(null)
  const [notice, setNotice] = useState('')
  const heading = useRef(null)
  const upcoming = Date.parse(e.slot) > Date.now()
  function close() {
    setEdit(null)
    requestAnimationFrame(() => heading.current?.focus())
  }
  async function save(currentSlot, slot) {
    try {
      const updated = await request('/api/client/appointment', 'PATCH', { currentSlot, slot }, token)
      close()
      feed.replace(updated)
      setNotice(
        slot
          ? 'Call moved. If you saved the old event, remove it and download the new one.'
          : 'Call cancelled. Remove the event from your calendar if you saved it.',
      )
    } catch (error) {
      await feed.refresh()
      if (!error.status) throw new Error('We lost the connection. Please refresh and check your booking.')
      throw error
    }
  }
  useEffect(() => {
    if (edit && (edit.slot !== e.slot || !upcoming)) {
      setNotice('The original time is no longer available. Please check your booking below.')
      close()
    }
  }, [edit, upcoming, e.slot])
  return (
    <section>
      <CalendarDays size={21} />
      <h2 tabIndex={-1} ref={heading}>
        {e.slot ? (upcoming ? 'Upcoming call' : 'Past call') : 'Arrange a call'}
      </h2>
      {notice && <p role="status">{notice}</p>}
      {e.slot && (
        <strong>
          {slotLabel(e.slot)}
          <br />
          30 minutes · Irish time
        </strong>
      )}
      <p>
        {!e.slot
          ? 'Message us with a day and time that would suit you.'
          : upcoming && e.hasPhone
            ? 'We’ll ring the number you gave us.'
            : upcoming
              ? 'Message us to confirm your contact details or to change the time.'
              : 'Send a message if you’d like to arrange another call.'}
      </p>
      {upcoming && e.hasPhone && (
        <div className="p-client-actions">
          <button className="p-button" onClick={() => setEdit({ slot: e.slot, cancel: false })}>
            Change time
          </button>
          <button className="p-text danger" onClick={() => setEdit({ slot: e.slot, cancel: true })}>
            Cancel call
          </button>
        </div>
      )}
      <AppointmentFile slot={e.slot} />
      {edit && <ClientAppointmentDialog current={edit.slot} cancel={edit.cancel} close={close} save={save} />}
    </section>
  )
}

function Client({ token }) {
  const feed = useData(token ? '/api/client' : '', token, true)
  const e = feed.data
  return (
    <>
      <header className="p-header">
        <div className="p-limit">
          <Brand />
          <span className="p-private">
            <LockKeyhole size={15} />
            Client area
          </span>
        </div>
      </header>
      <main className="p-limit p-client">
        {!token ? (
          <div className="p-empty">
            <LockKeyhole />
            <h1>Use your private link</h1>
            <p>Open the full link saved when you sent your enquiry.</p>
            <a className="p-button" href="/contact">
              Ask for help <ArrowUpRight size={16} />
            </a>
          </div>
        ) : !e ? (
          <Loading feed={feed} title="Could not open this conversation" />
        ) : (
          <>
            <div className="p-heading">
              <div>
                <span className="p-label">Enquiry #{e.id}</span>
                <h1>{e.name}</h1>
              </div>
              <Refresh feed={feed} />
            </div>
            <Problem message={feed.error} />
            <div className="p-two">
              <section className="p-panel">
                <div className="p-panel-title">
                  <h2>Conversation</h2>
                  <small>Irish time</small>
                </div>
                <Thread enquiry={e} token={token} update={feed.replace} />
              </section>
              <aside className="p-panel p-facts">
                <ClientAppointment feed={feed} token={token} />
                <section>
                  <LockKeyhole size={21} />
                  <h2>Keep your link safe</h2>
                  <p>
                    Save this link to check for replies. Anyone with it can read and send messages and change
                    or cancel a booked call.
                  </p>
                  <CopyLink url={linkFor(token)} />
                </section>
              </aside>
            </div>
          </>
        )}
      </main>
    </>
  )
}

function SignIn({ onSuccess }) {
  const [visible, setVisible] = useState(false)
  const { busy, error, run } = useTask()
  function submit(e) {
    e.preventDefault()
    const password = new FormData(e.target).get('password')
    run(async () => {
      await request('/api/admin/login', 'POST', { password })
      onSuccess()
    })
  }
  return (
    <div className="p-signin">
      <header className="p-limit">
        <Brand />
        <a href="/" className="p-text">
          View site <ArrowUpRight size={16} />
        </a>
      </header>
      <main className="p-panel">
        <span className="p-label">Foldline / Admin</span>
        <h1>Team sign in</h1>
        <p>Manage enquiries, calls and website details.</p>
        <form onSubmit={submit}>
          <input hidden readOnly autoComplete="username" value="Foldline team" />
          <label htmlFor="p-password">Password</label>
          <div className="p-control">
            <input
              required
              id="p-password"
              type={visible ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
            />
            <button
              type="button"
              className="p-bare"
              aria-label={visible ? 'Hide password' : 'Show password'}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          <Problem message={error} />
          <button className="p-button" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
            <ArrowRight size={17} />
          </button>
        </form>
        <a className="p-text seller-link" href="/admin/rep">
          Sales rep sign in <ArrowRight size={16} />
        </a>
      </main>
    </div>
  )
}

function CallEditor({ enquiry, close, save }) {
  const feed = useData('/api/slots')
  const [slot, setSlot] = useState('')
  const { busy, error, run } = useTask()
  const ref = useRef(null)
  useEffect(() => {
    ref.current.showModal()
  }, [])
  const [current] = useState(enquiry.slot)
  const change = (value) =>
    run(async () => {
      await save({ slot: value, currentSlot: current || null })
      close()
    })
  return (
    <dialog ref={ref} onCancel={close} className="p-dialog" aria-label="Manage call">
      <div className="p-row">
        <h2>{current ? 'Manage call' : 'Book a call'}</h2>
        <button className="p-bare" aria-label="Close dialog" onClick={close}>
          <X size={21} />
        </button>
      </div>
      <p>{enquiry.name}</p>
      {current && (
        <>
          <strong>{slotLabel(current)} · Irish time</strong>
          <AppointmentFile slot={current} />
        </>
      )}
      <label htmlFor="p-slot">Available calls (30 minutes, Irish time)</label>
      <select value={slot} id="p-slot" onChange={(e) => setSlot(e.target.value)}>
        <option value="">
          {feed.busy ? 'Loading…' : feed.data?.slots.length ? 'Select a time' : 'No times available'}
        </option>
        {feed.data?.slots.map((s) => (
          <option key={s} value={s}>
            {slotLabel(s)}
          </option>
        ))}
      </select>
      <p>Confirm the change with the client separately. No notification will be sent.</p>
      <Problem message={feed.error || error} />
      <div className="p-row">
        {current && (
          <ConfirmAction
            className="p-text danger"
            title="Remove this booking?"
            disabled={busy}
            description="This releases the time for other clients. The enquiry will be kept."
            onConfirm={() => change(null)}
          >
            Remove booking
          </ConfirmAction>
        )}
        <button className="p-button" disabled={!slot || busy} onClick={() => change(slot)}>
          {current ? 'Reschedule' : 'Book call'}
        </button>
      </div>
    </dialog>
  )
}

function Notes({ enquiry, save, drafts }) {
  const [owner, setOwner] = useDraft(drafts, 'owner-' + enquiry.id, enquiry.owner)
  const [followUp, setFollowUp] = useDraft(drafts, 'follow-' + enquiry.id, enquiry.followUp)
  const [notes, setNotes] = useDraft(drafts, 'notes-' + enquiry.id, enquiry.notes)
  const [saved, setSaved] = useState(false)
  const { busy, error, run } = useTask()
  const changed = Object.fromEntries(
    Object.entries({ notes, owner, followUp }).filter(([key, value]) => value !== enquiry[key]),
  )
  return (
    <form
      className="p-pad"
      onSubmit={(e) => {
        e.preventDefault()
        run(async () => {
          await save(changed)
          setOwner(undefined)
          setFollowUp(undefined)
          setNotes(undefined)
          setSaved(true)
        })
      }}
    >
      <div className="p-ownership">
        <label>
          Lead owner
          <input
            maxLength={80}
            disabled={busy}
            placeholder="Team member"
            value={owner}
            onChange={(e) => {
              setOwner(e.target.value)
              setSaved(false)
            }}
          />
        </label>
        <label>
          Follow-up date
          <input
            type="date"
            disabled={busy}
            value={followUp}
            max="9999-12-31"
            onChange={(e) => {
              setFollowUp(e.target.value)
              setSaved(false)
            }}
          />
        </label>
      </div>
      <label htmlFor="p-notes">Team only · hidden from the client</label>
      <textarea
        id="p-notes"
        rows={8}
        disabled={busy}
        value={notes}
        onChange={(e) => {
          setNotes(e.target.value)
          setSaved(false)
        }}
        placeholder="Record your next steps, call notes or project details…"
        maxLength={8000}
      />
      <Problem message={error} />
      <button className="p-button" disabled={busy || !Object.keys(changed).length}>
        {busy
          ? 'Saving…'
          : saved
            ? 'Saved'
            : 'owner' in changed || 'followUp' in changed
              ? 'Save details'
              : 'Save notes'}
      </button>
    </form>
  )
}

function Access({ enquiry, remove }) {
  const [link, setLink] = useState('')
  const { busy, error, run } = useTask()
  const path = adminPath + '/' + enquiry.id
  function rotate() {
    run(async () => {
      const { token } = await request(path + '/token', 'POST', {})
      setLink(linkFor(token))
    })
  }
  function erase() {
    run(async () => {
      await request(path, 'DELETE')
      remove(enquiry.id)
    })
  }
  return (
    <div className="p-pad">
      <h3>Client access</h3>
      {link ? (
        <>
          <p>
            The previous link has expired. Copy this one before leaving and share it only with the verified
            client.
          </p>
          <CopyLink url={link} />
        </>
      ) : (
        <>
          <p>
            If the client loses their link, verify their identity first. Replacing the link disables the old
            one immediately.
          </p>
          <ConfirmAction
            className="p-button light"
            title="Replace this link?"
            disabled={busy}
            description="The current link will stop working. You’ll need to share the new one with the client."
            onConfirm={rotate}
          >
            Replace private link
          </ConfirmAction>
        </>
      )}
      <hr />
      <h3>Delete enquiry</h3>
      <p>
        Removes contact details, messages, notes, bookings and the linked sales record. Check contract records
        first.
      </p>
      <ConfirmAction
        className="p-button light danger"
        title="Delete this enquiry?"
        disabled={busy}
        description="This permanently removes the conversation, notes, booking and any linked sales record, including its value in ARR reports. Contact blocks remain. You can’t undo this."
        onConfirm={erase}
      >
        <Trash2 size={16} />
        Delete enquiry
      </ConfirmAction>
      <Problem message={error} />
    </div>
  )
}

function Enquiry({ enquiry: e, update, back, remove, drafts }) {
  const [tab, setTab] = useState('Conversation')
  const [editingCall, setEditingCall] = useState(false)
  const { busy, error, run } = useTask()
  const save = async (changes) => {
    const next = await request(adminPath + '/' + e.id, 'PATCH', changes)
    update(next)
    return next
  }
  return (
    <section className="p-panel p-detail">
      <div className="p-pad">
        <button className="p-text p-back" onClick={back}>
          <ArrowLeft size={16} />
          All enquiries
        </button>
        <div className="p-row">
          <span className="p-label">
            #{e.id} · {longDate.format(new Date(e.createdAt))}
          </span>
          <div className="p-status">
            <select
              aria-label="Status"
              value={e.status}
              disabled={busy}
              onChange={(event) => {
                const status = event.target.value
                run(() => save({ status }))
              }}
            >
              {statuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
            <ChevronDown size={16} />
          </div>
        </div>
        <Problem message={error} />
        <h2>{e.name}</h2>
        {e.company && <p>{e.company}</p>}
        <div className="p-contacts">
          <a className="p-text" href={'mailto:' + e.email}>
            <Mail size={15} />
            {e.email}
          </a>
          {e.phone && (
            <a className="p-text" href={'tel:' + e.phone}>
              <Phone size={15} />
              {e.phone}
            </a>
          )}
        </div>
        {(e.service || e.budget) && (
          <div className="p-contacts">
            {e.service && (
              <span>
                <small>Service</small> {e.service}
              </span>
            )}
            {e.budget && (
              <span>
                <small>Budget</small> {e.budget}
              </span>
            )}
          </div>
        )}
        <div className="p-contacts">
          {e.owner && (
            <span>
              <small>Owner</small> {e.owner}
            </span>
          )}
          {e.followUp && (
            <span className={due(e) ? 'p-due' : ''}>
              {due(e) ? 'Follow-up due' : 'Follow-up'} · {longDate.format(new Date(e.followUp))}
            </span>
          )}
          <button className="p-text p-assign" onClick={() => setTab('Internal notes')}>
            {e.owner || e.followUp ? 'Edit assignment' : 'Assign owner or follow-up'}
          </button>
        </div>
        <div className="p-row p-booking">
          <span>
            <CalendarDays size={16} />
            {e.slot ? slotLabel(e.slot) + ' · Irish time' : 'No call scheduled'}
          </span>
          <button className="p-text" onClick={() => setEditingCall(true)}>
            {e.slot ? 'Manage' : 'Book a call'}
          </button>
        </div>
      </div>
      <div className="p-tabs">
        {['Conversation', 'Internal notes', 'Access'].map((name) => (
          <button key={name} onClick={() => setTab(name)} aria-pressed={tab === name}>
            {name}
          </button>
        ))}
      </div>
      <div hidden={tab !== 'Conversation'}>
        <Thread enquiry={e} update={update} drafts={drafts} />
      </div>
      <div hidden={tab !== 'Internal notes'}>
        <Notes enquiry={e} save={save} drafts={drafts} />
      </div>
      {tab === 'Access' && <Access enquiry={e} remove={remove} />}
      {editingCall && <CallEditor enquiry={e} save={save} close={() => setEditingCall(false)} />}
    </section>
  )
}

function Enquiries({ feed, selected, select, drafts }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [dueOnly, setDueOnly] = useState(false)
  const [preview, setPreview] = useState(null)
  const all = feed.data.enquiries
  const dueCount = all.filter(due).length
  const entries = all.filter((e) => {
    const search = [e.name, e.company, e.email, e.phone, e.service, e.owner, '#' + e.id]
      .join(' ')
      .toLowerCase()
    return (
      (!filter || filter === e.status) && (!dueOnly || due(e)) && search.includes(query.trim().toLowerCase())
    )
  })
  const chosen = entries.find((e) => e.id === (selected ?? preview)) || entries[0]
  useEffect(() => {
    setPreview(chosen?.id)
  }, [chosen?.id])
  const update = (next) => {
    if (filter && next.status !== filter) setFilter('')
    if (dueOnly && !due(next)) setDueOnly(false)
    if (query && chosen?.owner !== next.owner) setQuery('')
    feed.replace((current) => ({
      enquiries: [next, ...current.enquiries.filter((e) => e.id !== next.id)],
    }))
  }
  const remove = (id) => {
    drafts.current.delete('reply-' + id)
    drafts.current.delete('notes-' + id)
    drafts.current.delete('owner-' + id)
    drafts.current.delete('follow-' + id)
    feed.replace((current) => ({ enquiries: current.enquiries.filter((e) => e.id !== id) }))
    select(null)
  }
  return (
    <>
      <div className="p-heading p-export">
        <h1>
          Enquiries <small>{all.length}</small>
        </h1>
        <div className="p-row">
          {all.length > 0 && (
            <button
              className="p-button plain"
              disabled={!entries.length}
              title="Download matching leads without private notes or messages"
              onClick={() => exportLeads(entries)}
            >
              <Download size={15} />
              Export CSV ({entries.length})
            </button>
          )}
          <Refresh feed={feed} />
        </div>
      </div>
      <Problem message={feed.error} />
      {!all.length ? (
        <div className="p-panel p-empty">
          <Inbox size={33} strokeWidth={1.6} />
          <h2>Your inbox is empty</h2>
          <p>New enquiries and consultation requests will appear here.</p>
          <a className="p-button" href="/">
            View website
            <ArrowUpRight size={16} />
          </a>
        </div>
      ) : (
        <div className={'p-inbox ' + (selected && chosen ? 'selected' : '')}>
          <aside className="p-panel p-index">
            <div className="p-index-top">
              <div className="p-control">
                <Search size={17} />
                <input
                  type="search"
                  aria-label="Search enquiries"
                  placeholder="Search enquiries"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    select(null)
                  }}
                />
              </div>
              <select
                aria-label="Filter by status"
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value)
                  select(null)
                }}
              >
                <option value="">All statuses</option>
                {statuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
              {(dueCount > 0 || dueOnly) && (
                <button
                  className="p-due-filter"
                  aria-pressed={dueOnly}
                  onClick={() => {
                    setDueOnly(!dueOnly)
                    select(null)
                  }}
                >
                  <CalendarDays size={15} />
                  Due follow-ups ({dueCount})
                </button>
              )}
            </div>
            <div className="p-entries">
              {entries.map((e) => (
                <button key={e.id} aria-pressed={chosen?.id === e.id} onClick={() => select(e.id)}>
                  <span className="p-row">
                    <strong>{e.name}</strong>
                    <time dateTime={e.updatedAt}>{shortDate.format(new Date(e.updatedAt))}</time>
                  </span>
                  <span className="p-preview">{e.company || e.email}</span>
                  {(e.owner || e.followUp) && (
                    <span className="p-tracking">
                      {e.owner && <small>{e.owner}</small>}
                      {e.followUp && (
                        <small className={due(e) ? 'p-due' : ''}>
                          {due(e) ? 'Due' : 'Follow up'} {shortDate.format(new Date(e.followUp))}
                        </small>
                      )}
                    </span>
                  )}
                  <span className="p-row">
                    <small className={e.status === 'New' ? 'p-new' : ''}>{e.status}</small>
                    {e.messages.at(-1)?.author === 'client' && (
                      <small>
                        <MessageCircle size={13} />
                        Awaiting reply
                      </small>
                    )}
                  </span>
                </button>
              ))}
              {!entries.length && (
                <div className="p-pad">
                  <p>No matching enquiries.</p>
                </div>
              )}
            </div>
          </aside>
          {chosen && (
            <Enquiry
              key={chosen.id}
              enquiry={chosen}
              update={update}
              back={() => select(null)}
              remove={remove}
              drafts={drafts}
            />
          )}
        </div>
      )}
    </>
  )
}

function Availability() {
  const feed = useData('/api/admin/availability')
  const [date, setDate] = useState('')
  const { busy, error, run } = useTask()
  if (!feed.data) return <Loading feed={feed} />
  const days = feed.data.blockedDates
  const change = (blockedDates) =>
    run(async () => {
      feed.replace(await request('/api/admin/availability', 'PATCH', { blockedDates }))
      setDate('')
    })
  const today = dublinDay(new Date())
  const last = new Date(Date.parse(today) + 365 * 86400000).toISOString().slice(0, 10)
  return (
    <section className="p-panel p-pad p-availability">
      <h2>Days off</h2>
      <p>Block new bookings on a date. Existing calls stay booked until you change them.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          change([...days, date])
        }}
      >
        <input
          type="date"
          value={date}
          min={today}
          max={last}
          aria-label="Date to block"
          required
          onChange={(e) => setDate(e.target.value)}
        />
        <button className="p-button" disabled={busy || !date || days.includes(date)}>
          <Plus size={16} />
          Block
        </button>
      </form>
      <Problem message={error} />
      {days.map((day) => (
        <div key={day} className="p-row">
          <span>{longDate.format(new Date(day))}</span>
          <button className="p-text" disabled={busy} onClick={() => change(days.filter((d) => d !== day))}>
            Unblock
          </button>
        </div>
      ))}
    </section>
  )
}

function Schedule({ feed, open }) {
  const [past, setPast] = useState(false)
  const calls = feed.data.enquiries
    .filter((e) => e.slot && Date.parse(e.slot) + 1800000 < Date.now() === past)
    .sort((a, b) => (past ? b.slot.localeCompare(a.slot) : a.slot.localeCompare(b.slot)))
  return (
    <>
      <div className="p-heading">
        <h1>Schedule</h1>
        <Refresh feed={feed} />
      </div>
      <Problem message={feed.error} />
      <div className="p-two">
        <section className="p-panel p-calls">
          <div className="p-tabs">
            <button aria-pressed={!past} onClick={() => setPast(false)}>
              Upcoming
            </button>
            <button aria-pressed={past} onClick={() => setPast(true)}>
              Past calls
            </button>
            <small>Irish time</small>
          </div>
          {!calls.length && (
            <div className="p-empty">
              <CalendarDays size={31} />
              <h2>{past ? 'No past calls' : 'No upcoming calls'}</h2>
              <p>Consultations last 30 minutes. Clients can book on weekdays up to 21 days ahead.</p>
            </div>
          )}
          {calls.map((e) => (
            <button key={e.id} className="p-call" onClick={() => open(e.id)}>
              <div>
                <small>{longDate.format(new Date(e.slot))}</small>
                <strong>{callTime.format(new Date(e.slot))}</strong>
              </div>
              <div>
                <strong>{e.name}</strong>
                <small>{e.company || e.service}</small>
              </div>
              <ArrowRight size={19} />
            </button>
          ))}
        </section>
        <Availability />
      </div>
    </>
  )
}

const groups = [
  [
    'Company details',
    'Leave fields blank to hide them on the website.',
    [
      ['legalName', 'Legal company name', 160],
      ['registrationNumber', 'Company number', 50],
      ['vatNumber', 'VAT number', 50],
      ['address', 'Registered address', 350, 3],
      ['email', 'Contact email', 254, 'email'],
      ['phone', 'Phone number', 32, 'tel'],
    ],
  ],
  [
    'Website copy',
    'Keep the headline short so it works on small screens.',
    [
      ['availability', 'Availability line', 55],
      ['headline', 'Homepage headline', 90],
      ['intro', 'Introduction', 300, 3],
      ['about', 'About Foldline', 1200, 5],
    ],
  ],
  [
    'Pricing',
    'Use whole euro amounts without currency signs or commas.',
    [
      ['reviewPrice', 'Workflow review (€)', 7],
      ['automationPrice', 'Automation sprint (€)', 7],
      ['softwarePrice', 'Custom software (€)', 7],
    ],
  ],
  ...copyGroups,
]

function Website() {
  const feed = useData('/api/settings')
  const [changes, setChanges] = useState({})
  const [saved, setSaved] = useState(false)
  const { busy, error, run } = useTask()
  const dirty = Object.keys(changes).length > 0
  useEffect(() => {
    if (!dirty) return
    const warn = (event) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  if (!feed.data) return <Loading feed={feed} />
  function save(event) {
    event.preventDefault()
    run(async () => {
      feed.replace(await request('/api/admin/settings', 'PATCH', changes))
      setChanges({})
      setSaved(true)
    })
  }
  return (
    <>
      <div className="p-heading">
        <h1>Website</h1>
        <a className="p-text" href="/" target="_blank" rel="noopener noreferrer">
          View site <ArrowUpRight size={16} />
        </a>
      </div>
      <form className="p-settings" onSubmit={save}>
        {groups.map(([title, hint, fields], i) => (
          <section key={title}>
            <div>
              <h2>{title}</h2>
              <p>{hint}</p>
            </div>
            <div className="p-panel p-pad">
              {fields.map(([name, label, maxLength, type]) => {
                const props = {
                  name,
                  maxLength,
                  required: i !== 0 && !optionalCopy(name),
                  disabled: busy,
                  value: changes[name] ?? feed.data[name],
                  onChange(e) {
                    setSaved(false)
                    setChanges({ ...changes, [name]: e.target.value })
                  },
                }
                return (
                  <label key={name}>
                    {label}
                    {typeof type === 'number' ? (
                      <textarea {...props} rows={type} />
                    ) : (
                      <input
                        {...props}
                        type={type || 'text'}
                        inputMode={i === 2 ? 'numeric' : undefined}
                        pattern={i === 2 ? '[1-9][0-9]{0,6}' : undefined}
                      />
                    )}
                  </label>
                )
              })}
            </div>
          </section>
        ))}
        <footer className="p-row">
          {error ? (
            <Problem message={error} />
          ) : (
            <span role="status">
              {saved
                ? 'Changes published.'
                : dirty
                  ? 'Changes will go live when you publish.'
                  : 'No pending changes'}
            </span>
          )}
          <button className="p-button" disabled={!dirty || busy}>
            {busy ? 'Publishing…' : 'Publish changes'}
          </button>
        </footer>
      </form>
    </>
  )
}

function Admin() {
  const drafts = useRef(new Map())
  const [signedIn, setSignedIn] = useState(true)
  const [page, changePage] = useState(
    window.location.pathname.replace(/\/+$/, '') === '/admin/sales' ? 'Sales' : 'Inbox',
  )
  function setPage(next) {
    history.replaceState(null, '', next === 'Sales' ? '/admin/sales' : '/admin')
    changePage(next)
  }
  const [selected, setSelected] = useState(null)
  const feed = useData(signedIn ? adminPath : '', undefined, true)
  const { busy, error, run } = useTask()
  useEffect(() => {
    function clear() {
      drafts.current.clear()
      feed.replace(null)
      changePage(window.location.pathname.startsWith('/admin/sales') ? 'Sales' : 'Inbox')
      setSelected(null)
      setSignedIn(false)
    }
    window.addEventListener('sessionexpired', clear)
    return () => window.removeEventListener('sessionexpired', clear)
  }, [feed.replace])
  if (!signedIn) return <SignIn onSuccess={() => setSignedIn(true)} />
  if (!feed.data) return <Loading feed={feed} />
  function logout() {
    run(async () => {
      await request('/api/admin/logout', 'POST', {})
      window.dispatchEvent(new Event('sessionexpired'))
    })
  }
  return (
    <>
      <header className="p-header">
        <div className="p-limit">
          <Brand />
          <nav aria-label="Admin">
            {[
              [Inbox, 'Inbox'],
              [ChartNoAxesCombined, 'Sales'],
              [CalendarDays, 'Schedule'],
              [Settings2, 'Website'],
              [Newspaper, 'Blog'],
            ].map(([Icon, name]) => (
              <button key={name} aria-pressed={name === page} onClick={() => setPage(name)}>
                <Icon size={16} />
                {name}
              </button>
            ))}
          </nav>
          <button className="p-text" onClick={logout} disabled={busy}>
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </header>
      <main className="p-limit p-admin">
        <Problem message={error} />
        <div hidden={page !== 'Inbox'}>
          <Enquiries
            feed={feed}
            selected={selected}
            select={setSelected}
            drafts={drafts}
            key={page === 'Schedule' ? 'schedule' : 'inbox'}
          />
        </div>
        {page === 'Sales' && (
          <Sales
            request={request}
            enquiries={feed.data.enquiries}
            onSync={feed.refresh}
            openInbox={(id) => {
              setSelected(id)
              setPage('Inbox')
            }}
          />
        )}
        {page === 'Schedule' && (
          <Schedule
            feed={feed}
            open={(id) => {
              setSelected(id)
              setPage('Inbox')
            }}
          />
        )}
        <div hidden={page !== 'Blog'}>
          <BlogEditor />
        </div>
        <div hidden={page !== 'Website'}>
          <Website />
        </div>
      </main>
    </>
  )
}

export function Portal() {
  const seller = /^\/admin\/rep\/?$/.test(location.pathname)
  const admin = window.location.pathname.startsWith('/admin')
  const [token, setToken] = useState(window.location.hash.slice(1))
  useEffect(() => {
    document.title = (seller ? 'Sales workspace' : admin ? 'Team workspace' : 'Client area') + ' · Foldline'
    const change = () => setToken(window.location.hash.slice(1))
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [admin, seller])
  return (
    <div className="portal">
      {seller ? <RepPortal request={request} /> : admin ? <Admin /> : <Client key={token} token={token} />}
    </div>
  )
}
