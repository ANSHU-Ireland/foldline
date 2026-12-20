import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, Copy, RefreshCw, UserPlus } from 'lucide-react'
import { phase, summary } from './sales-plan'
import './team.css'

const when = (at) =>
  new Date(at).toLocaleString('en-IE', {
    timeZone: 'Europe/Dublin',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
const owner = 'Foldline'
const statusOf = (rep) =>
  rep.status === 'pending' && Date.parse(rep.expiresAt) < Date.now() ? 'expired' : rep.status
const initials = (name) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
const full = (rep) => rep.name + ' · ' + rep.email

function Setup({ ticket, dismiss }) {
  const box = useRef(null)
  const [copy, setCopy] = useState('')
  useEffect(() => {
    box.current?.focus()
    const timer = setTimeout(dismiss, Math.max(0, Date.parse(ticket.expiresAt) - Date.now()))
    return () => clearTimeout(timer)
  }, [ticket, dismiss])
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(ticket.url)
      setCopy('Copied')
    } catch {
      box.current?.select()
      setCopy('Select and copy the link above.')
    }
  }
  return (
    <section className="tm-setup">
      <h3>Set up access for {ticket.name}</h3>
      <p>
        Share privately with <strong>{ticket.email}</strong> after verifying their identity. Anyone with this
        link can choose their password. It works once, until {when(ticket.expiresAt)} Irish time.
      </p>
      <label>
        Private setup link
        <input ref={box} readOnly autoComplete="off" value={ticket.url} onFocus={(e) => e.target.select()} />
      </label>
      <div className="tm-actions">
        <button className="p-button" onClick={copyLink}>
          {copy === 'Copied' ? <Check size={16} /> : <Copy size={16} />} Copy link
        </button>
        <button className="p-text" onClick={dismiss}>
          Dismiss link
        </button>
        <small role="status">{copy || 'No email sent. Copy now. The link cannot be retrieved later.'}</small>
      </div>
    </section>
  )
}

function People({ data, manage, locked }) {
  return data.reps.map((rep) => {
    const assigned = data.items.filter((a) => a.repId === rep.id)
    const stats = summary(assigned, data.day)
    const status = statusOf(rep)
    const metrics = [
      ['Assigned', assigned.length],
      ['Due', stats.due],
      ['Booked', assigned.filter((a) => phase(a, data.day) === 'Booked').length],
      ['Qualified', assigned.filter((a) => a.stage === 'Qualified').length],
    ]
    function confirm(action) {
      const verb = action === 'disable' ? 'Disable access' : 'Create a new setup link'
      if (
        window.confirm(
          verb +
            ' for ' +
            full(rep) +
            '? This signs them out and invalidates their password, setup link and outstanding booking links. Their assigned accounts and booked calls stay in place.',
        )
      ) {
        manage({ action, id: rep.id })
      }
    }
    return (
      <article className="tm-person" key={rep.id}>
        <div className="tm-who">
          <span aria-hidden="true" className="tm-initials">
            {initials(rep.name)}
          </span>
          <div>
            <div className="tm-name">
              <strong>{rep.name}</strong>
              <span className={'tm-status ' + status}>{status}</span>
            </div>
            <small>{rep.email}</small>
            <small>
              {status === 'pending'
                ? 'Set up by ' + when(rep.expiresAt)
                : status === 'expired'
                  ? 'Issue a new link to continue'
                  : rep.lastLogin
                    ? 'Last sign-in ' + when(rep.lastLogin)
                    : 'No sign-in yet'}
            </small>
          </div>
        </div>
        <dl>
          {metrics.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <div className="tm-actions">
          <button className="p-text" disabled={locked} onClick={() => confirm('reset')}>
            {status === 'active' ? 'Reset access' : 'New setup link'}
          </button>
          {status !== 'disabled' && (
            <button className="p-text danger" disabled={locked} onClick={() => confirm('disable')}>
              Disable access
            </button>
          )}
        </div>
      </article>
    )
  })
}

function Assign({ data, load, locked, show }) {
  const [query, search] = useState('')
  const [source, from] = useState('owner')
  const [target, to] = useState('')
  const [picks, choose] = useState([])
  const [page, turn] = useState(0)
  const active = data.reps.filter((r) => r.status === 'active')
  const rep = active.find((r) => String(r.id) === target)
  const items = data.items.filter(
    (a) =>
      (source === 'all' || source === String(a.repId ?? 'owner')) &&
      [a.company, a.county, a.sector, a.stage].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  const canMove = (a) =>
    (!a.blocked || a.repId !== null) &&
    (!target || ((target === 'owner' || !a.blocked) && String(a.repId ?? 'owner') !== target))
  const actions = items.filter(canMove)
  const selected = actions.filter((a) => picks.some((p) => p.id === a.id && p.revision === a.revision))
  const outdated = selected.length !== picks.length
  const returning = target === 'owner'
  const pages = Math.max(1, Math.ceil(items.length / 15))
  const index = Math.min(page, pages - 1)
  const ready = !locked && !outdated && picks.length && (returning || rep)
  function changeFilter(fn, value) {
    fn(value)
    choose([])
    turn(0)
  }
  async function assign() {
    if (!ready) return
    const question =
      (returning ? 'Return ' : 'Assign ') +
      picks.length +
      ' account' +
      (picks.length === 1 ? '' : 's') +
      ' to ' +
      (returning ? owner : full(rep)) +
      '? '
    if (
      !window.confirm(
        question +
          'This changes access immediately and cancels outstanding booking links. Existing appointments remain.',
      )
    )
      return
    await load({
      action: 'assign',
      repId: returning ? null : rep.id,
      accounts: picks.map(({ id, revision }) => ({ id, revision })),
    })
    choose([])
  }
  return (
    <section className="p-panel tm-assign">
      <div className="p-pad">
        <h2>Assign accounts</h2>
        <p>
          Check sales notes and contact permissions before sharing. The assigned rep can read prior sales
          notes. Only active reps can receive accounts. Blocked accounts can only return to Foldline.
        </p>
        <div className="tm-filters">
          <label>
            Search companies
            <input
              type="search"
              placeholder="Business, county, sector or stage"
              value={query}
              onChange={(e) => changeFilter(search, e.target.value)}
            />
          </label>
          <label>
            Current assignment
            <select value={source} onChange={(e) => changeFilter(from, e.target.value)}>
              <option value="owner">Foldline · no rep</option>
              <option value="all">Everyone</option>
              {data.reps.map((r) => (
                <option key={r.id} value={r.id}>
                  {full(r)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Assign to
            <select value={target} onChange={(e) => to(e.target.value)}>
              <option value="">Select a recipient</option>
              <option value="owner">Return to Foldline</option>
              {active.map((r) => (
                <option key={r.id} value={r.id}>
                  {full(r)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="tm-actions tm-batch">
        <strong>{picks.length} selected</strong>
        <button
          className="p-text"
          disabled={locked || !actions.length}
          onClick={() => choose(actions.slice(0, 100))}
        >
          {actions.length > 100 ? 'Select first 100' : 'Select eligible (' + actions.length + ')'}
        </button>
        <button disabled={!picks.length || locked} className="p-text" onClick={() => choose([])}>
          Clear
        </button>
        <button disabled={!ready} className="p-button" onClick={assign}>
          Assign accounts <ArrowRight size={16} />
        </button>
      </div>
      {outdated && (
        <p role="alert" className="p-error">
          Some selections changed or are ineligible. Clear and select again.
        </p>
      )}
      {!items.length && (
        <p className="tm-empty">
          {data.items.length
            ? 'No matches in this view. Try another assignment or search.'
            : 'Add an account or generate leads in Sales, then assign them here.'}
        </p>
      )}
      {items.slice(index * 15, index * 15 + 15).map((a) => {
        const checked = picks.some((p) => p.id === a.id)
        return (
          <div key={a.id} className={'tm-company' + (checked ? ' tm-picked' : '')}>
            <label className="sl-check">
              <input
                type="checkbox"
                checked={checked}
                aria-label={a.company}
                disabled={locked || (!checked && (picks.length >= 100 || !canMove(a)))}
                onChange={() => choose(checked ? picks.filter((p) => p.id !== a.id) : [...picks, a])}
              />
              <span>
                {a.company}
                <small>{[a.county, a.sector].filter(Boolean).join(' · ')}</small>
              </span>
            </label>
            <span>{a.repId === null ? owner : a.owner}</span>
            <span>{a.blocked ? 'Do not contact' : phase(a, data.day)}</span>
            <button className="p-bare" aria-label={'Review ' + a.company} onClick={() => show(a.id)}>
              <ArrowUpRight size={17} />
            </button>
          </div>
        )
      })}
      {pages > 1 && (
        <div className="tm-actions tm-page">
          <button className="p-text" disabled={!index} onClick={() => turn(index - 1)}>
            Previous
          </button>
          <small>
            Page {index + 1} of {pages}
          </small>
          <button className="p-text" disabled={index >= pages - 1} onClick={() => turn(index + 1)}>
            Next
          </button>
        </div>
      )}
    </section>
  )
}

const verbs = {
  save: 'Updated',
  invite: 'Created booking link',
  revoke: 'Revoked link',
  add: 'Added',
  book: 'Booked call',
  incoming: 'Linked enquiry',
  pick: 'Selected for research',
  block: 'Blocked contact',
}
function Activity({ data, show }) {
  const [expanded, expand] = useState(false)
  const who = (id) => (id === null ? owner : data.reps.find((r) => r.id === id)?.name || 'Former rep')
  return (
    <section className="p-panel p-pad tm-activity">
      <h2>Recent sales activity</h2>
      <p>Up to 50 recent changes to existing accounts. Times are local to Ireland.</p>
      {data.activity.length === 0 && <small>Account changes will appear here.</small>}
      {data.activity.slice(0, expanded ? 50 : 5).map((a, i) => (
        <button key={i} className="tm-log" onClick={() => show(a.accountId)}>
          <time dateTime={a.at}>{when(a.at)}</time>
          <strong>{a.company}</strong>
          <span>
            {a.operation === 'assign'
              ? 'Assigned to ' + who(a.assigned)
              : who(a.actor) + ' · ' + (verbs[a.operation] || a.operation) + ' · ' + a.stage}
          </span>
          <ArrowUpRight size={16} />
        </button>
      ))}
      {data.activity.length > 5 && (
        <button className="p-text" onClick={() => expand(!expanded)}>
          {expanded ? 'Show fewer' : 'Show all ' + data.activity.length + ' changes'}
        </button>
      )}
    </section>
  )
}

export default function Team({ data, request, load, busy, show }) {
  const [waiting, wait] = useState(false)
  const [ticket, setTicket] = useState(null)
  const [error, fail] = useState('')
  const locked = waiting || busy
  const count = data.reps.filter((r) => r.status === 'active').length
  const heading = useRef(null)
  const dismiss = useCallback(() => setTicket(null), [])
  async function manage(body, form) {
    if (locked) return
    wait(true)
    fail('')
    setTicket(null)
    try {
      const result = await request('/api/admin/team', 'POST', body)
      form?.reset()
      if (result.token) {
        const person = result.reps.find((r) =>
          body.id ? r.id === body.id : r.email === body.email.trim().toLowerCase(),
        )
        setTicket({
          ...person,
          prior: data.reps,
          url: window.location.origin + '/admin/rep#activate=' + result.token,
        })
      }
      await load()
    } catch (e) {
      fail(e.message)
    } finally {
      wait(false)
      heading.current?.scrollIntoView({ block: 'start' })
    }
  }
  const visible =
    ticket &&
    (ticket.prior === data.reps ||
      data.reps.some((r) => r.id === ticket.id && r.status === 'pending' && r.expiresAt === ticket.expiresAt))
  return (
    <div className="tm-space">
      <section className="p-panel" ref={heading}>
        <div className="p-pad">
          <div className="tm-actions tm-heading">
            <h2>Sales team</h2>
            <small>
              {count} active · {data.reps.length} total
            </small>
            <button className="p-text" onClick={() => load()} disabled={locked}>
              <RefreshCw size={15} /> Refresh team
            </button>
          </div>
          <p>
            Reps sign in separately at{' '}
            <a className="tm-link" href="/admin/rep" target="_blank" rel="noreferrer">
              /admin/rep <ArrowUpRight size={13} />
            </a>
            . Once they set a password, refresh here to assign work.
          </p>
          <form
            className="tm-form"
            onSubmit={(e) => {
              e.preventDefault()
              manage(
                { action: 'create', ...Object.fromEntries(new FormData(e.currentTarget)) },
                e.currentTarget,
              )
            }}
          >
            <label>
              Full name
              <input required name="name" autoComplete="off" maxLength={80} />
            </label>
            <label>
              Work email
              <input required name="email" type="email" autoComplete="off" maxLength={254} />
            </label>
            <button disabled={locked} className="p-button">
              <UserPlus size={16} /> Create login
            </button>
          </form>
          {error && (
            <p role="alert" className="p-error">
              {error}
            </p>
          )}
          {visible && <Setup ticket={ticket} dismiss={dismiss} />}
        </div>
        {!!data.reps.length && (
          <div className="tm-hint">
            Figures reflect current assignments and stages. Disabling a rep leaves their accounts here for
            reassignment.
          </div>
        )}
        <People data={data} manage={manage} locked={locked} />
      </section>
      <Assign data={data} load={load} show={show} locked={locked} />
      <Activity data={data} show={show} />
    </div>
  )
}
