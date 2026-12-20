import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronRight,
  Copy,
  Download,
  ListFilter,
  Plus,
  RefreshCw,
  Search,
  CircleOff,
  Trash2,
} from 'lucide-react'
import {
  rates,
  projects,
  topicFor,
  mix,
  target,
  months,
  stages,
  goals,
  permissions,
  channels,
  phase,
  summary,
  threshold,
} from './sales-plan'
import './sales.css'
import Team from './Team'
import Funnel, { Today } from './Funnel'
import PitchKit, { Comparison } from './PitchKit'

const eur = (n) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n)
const fmt = (iso, time = false) =>
  iso
    ? new Date(iso).toLocaleString('en-IE', {
        timeZone: 'Europe/Dublin',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        ...(time ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } : {}),
      })
    : '—'
const num = (n) => n.toLocaleString('en-IE')
const url = '/api/admin/sales'
const due = (a, day) =>
  a.due && a.due <= day && !a.blocked && !['Lost', 'Ended', 'Won'].includes(phase(a, day))
const label = (s) => (s === 'Held' ? 'Call held' : s === 'Ready' ? 'Ready to reply' : s)
const stageOptions = [...stages.slice(0, 7), 'Live', 'Won', 'Lost', 'Ended']
const display = (a) =>
  a.key ? a.company.toLowerCase().replace(/(^|\s)\p{L}/gu, (x) => x.toUpperCase()) : a.company
function Attribution({ cat }) {
  if (cat.unavailable)
    return (
      <p className="p-error">Directory unavailable. Restore the CRO file before generating more companies.</p>
    )
  return (
    <small className="sales-credit">
      <a href={cat.sourceUrl} target="_blank" rel="noreferrer">
        {cat.source}
      </a>{' '}
      · {fmt(cat.asOf)}. Foldline filters and scores companies for research. No endorsement.{' '}
      <a href={cat.licence} target="_blank" rel="noreferrer">
        {cat.attribution}
      </a>
    </small>
  )
}
function exportAccounts(list, cat, day) {
  const rows = [
    [
      'Business',
      'CRO number',
      'Sector',
      'Registered county',
      'Research score',
      'Stage',
      'Source channel',
      'Service',
      'Monthly fee EUR',
      'One-off fee EUR',
      'Next review',
      'Sales blocked',
      'Record date',
      'Source',
      'Source URL',
      'Licence',
      'Attribution',
      'Adaptation',
    ],
    ...list.map((a) => [
      a.company,
      a.key?.split(':')[1],
      a.sector,
      a.county,
      a.score,
      phase(a, day),
      a.channel,
      projects[a.project] || a.plan,
      a.project ? '' : a.fee || '',
      a.project ? a.fee : '',
      a.due,
      a.blocked ? 'Yes' : 'No',
      a.asOf,
      a.source,
      a.sourceUrl,
      a.key ? cat.licence : '',
      a.key ? cat.attribution : '',
      a.key ? 'Foldline company selection and ranking' : '',
    ]),
  ]
  function cell(x) {
    let s = String(x ?? '')
      .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
      .trim()
    return '"' + (/^[=+@-]/.test(s.normalize('NFKC').trim()) ? "'" : '') + s.replaceAll('"', '""') + '"'
  }
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'Foldline-accounts-' + day + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}
function CopyText({ text, label = 'Copy draft' }) {
  const [msg, set] = useState('')
  return (
    <>
      <button
        type="button"
        className="p-button plain"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text)
            set('Copied')
          } catch {
            set('Select and copy the text above.')
          }
        }}
      >
        <Copy size={15} />
        {label}
      </button>{' '}
      <small role="status">{msg}</small>
    </>
  )
}
function Metrics({ data, stats, go }) {
  const active = Object.values(stats.active).reduce((a, b) => a + b, 0)
  return (
    <div className="sl-kpis p-panel">
      <button onClick={() => go('plan')}>
        <span>
          Live ARR <ArrowUpRight size={14} />
        </span>
        <strong>{eur(stats.arr)}</strong>
        <small>{eur(stats.live)} monthly recurring</small>
      </button>
      <button onClick={() => go('Live')}>
        <span>Active contracts</span>
        <strong>
          {active} <i>/ 38</i>
        </strong>
        <small>{eur(stats.committed)} monthly awaiting start</small>
      </button>
      <button onClick={() => go('Proposal')}>
        <span>Open proposals</span>
        <strong>{eur(stats.proposed)}</strong>
        <small>Proposed monthly fees</small>
      </button>
      <button onClick={() => go('Due')}>
        <span>Follow-ups due</span>
        <strong>{stats.due}</strong>
        <small>
          {data.items.filter((a) => a.slot && Date.parse(a.slot) > Date.now()).length} upcoming sales calls
        </small>
      </button>
    </div>
  )
}
function Revenue({ data, stats }) {
  const [ratio, set] = useState(20)
  const [close, setClose] = useState(40)
  const [volume, setVolume] = useState(1500)
  const goalmix = Object.entries(mix)
  const wins = (((Number(volume) * Number(ratio)) / 100) * 0.8 * (2 / 3) * 0.625 * Number(close)) / 100
  const scenario = Math.round((wins * 0.95 * target) / 38)
  return (
    <>
      <div className="p-panel p-pad sl-plan">
        <div>
          <div className="p-label">31 December 2027</div>
          <h2>{eur(target)} exit ARR</h2>
          <p>
            {eur(Math.max(target - stats.arr, 0))} to the stretch target. The threshold is €3M. Only signed
            contracts inside their service dates count at 12 times the current monthly fee.
          </p>
          <div className="sl-path" aria-label="Monthly recurring revenue targets for 2027">
            {months.map((m, i) => (
              <div key={i}>
                <small>{m}k</small>
                <span style={{ height: 2 + (120 * m) / 262 + 'px' }}></span>
                {new Date(2027, i, 1).toLocaleString('en-IE', { month: 'short' })}
              </div>
            ))}
          </div>
          <small>Planned monthly fees in euro, thousands. This is a target, not a forecast.</small>
        </div>
        <div>
          <h3>Contract mix</h3>
          {goalmix.map(([k, n]) => (
            <div key={k} className="sl-rule">
              <span>
                {k}
                <small>{eur(rates[k])} a month</small>
              </span>
              <b>
                {stats.active[k]} / {n}
              </b>
            </div>
          ))}
          <p>
            {stats.renew} active contracts end within 90 days. Check signed terms against billing. Exclude
            VAT, setup and pass-through costs.
          </p>
          <a className="p-text" href="/managed" target="_blank" rel="noreferrer">
            Review the public offer <ArrowUpRight size={15} />
          </a>
        </div>
      </div>
      <div className="p-panel p-pad sl-plan">
        <div>
          <h2>Funnel milestones</h2>
          <p>
            First recorded milestones on retained accounts, including preparation before 2027. Annual targets
            assume 40 acquisition weeks.
          </p>
          {Object.entries(goals).map(([k, n]) => (
            <div key={k} className="sl-progress">
              <span>{k === 'Research' ? 'Accounts added' : k === 'Live' ? 'Service started' : label(k)}</span>
              <progress max={n} value={stats.progress[k]} />
              <b>
                {stats.progress[k]} / {num(n)}
              </b>
            </div>
          ))}
          <small>
            Review size and fit before counting a company as researched. One organisation can reach several
            milestones.
          </small>
        </div>
        <div>
          <h3>Try the assumptions</h3>
          <p>What if fewer buyers book or accept?</p>
          {[
            [volume, setVolume, 'Companies reviewed', 3000],
            [ratio, set, 'Book a call (%)', 100],
            [close, setClose, 'Accept a proposal (%)', 100],
          ].map(([v, f, t, max]) => (
            <label key={t} className="sl-slider">
              {t} <b>{v}</b>
              <input type="range" min={0} max={max} value={v} onChange={(e) => f(+e.target.value)} />
            </label>
          ))}
          <strong className="sl-scenario">{eur(scenario)}</strong>
          <small>
            Illustrative exit ARR using the planned average fee. Assumes 80% attendance, two thirds qualify,
            62.5% reach proposal, 95% of starts stay active. No capacity cap.
          </small>
        </div>
      </div>
      <div className="p-panel p-pad">
        <h2>Where business comes from</h2>
        <div className="sl-channels">
          {channels.map((c) => {
            const a = data.items.filter((x) => x.channel === c)
            const s = summary(a, data.day)
            return (
              <div key={c}>
                <strong>{c}</strong>
                <small>
                  {a.length} accounts · {s.progress.Booked} booked
                </small>
                <b>{eur(s.arr)} ARR</b>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
function Guide() {
  const plays = [
    [
      'Find the real cost',
      '“Think of the last delivery that held up an invoice. What went wrong? Who had to put it right?”',
      'Ask the buyer to recall a specific incident. Establish volume, handling time and rework. Show the cost of leaving it alone and the cost of changing it. Never treat a delayed €10,000 invoice as a €10,000 loss.',
    ],
    [
      'Invite a small test',
      '“The order says twelve and the driver signed for ten. Which amount would you release?”',
      'Use the docket demo before asking for a meeting. Let them choose whether to pause or draft. Ask how their own rules differ.',
    ],
    [
      'Hear the objection',
      '“It sounds like your concern is keeping control. Which decisions should always stay with a person?”',
      'Reflect their words before answering. If price is the concern, compare a change to an existing tool, a single build and a managed service using the same evidence. Recommend the smallest useful option.',
    ],
    [
      'Get a specific next step',
      '“Would it help to time ten dockets this week? If so, who could check them, and when should we review the result?”',
      'Let them choose a date or decline. After a requested call, record the owner, the action and the agreed date. Stop when they opt out.',
    ],
    [
      'Keep accounts by showing the work',
      '“Last month, which exceptions did we catch and which did your team still have to fix?”',
      'Agree the baseline at handover. Review net time, reversals and exceptions at 30, 60 and 90 days. Review renewal at least 90 days before expiry. Discuss other workflows only with demonstrated benefit.',
    ],
  ]
  return (
    <div className="p-panel p-pad sl-guide">
      <h2>How to run a discovery call</h2>
      <p>
        Ask permission to take notes. Keep the buyer’s own wording and let them correct it. An introduction
        does not establish permission to promote a service.
      </p>
      {plays.map(([title, q, why], i) => (
        <div key={title}>
          <span className="p-label">0{i + 1}</span>
          <div>
            <h3>{title}</h3>
            <blockquote>{q}</blockquote>
            <p>{why}</p>
          </div>
        </div>
      ))}
      <a className="p-button" href="/demo" target="_blank" rel="noreferrer">
        Open the example <ArrowUpRight size={16} />
      </a>
    </div>
  )
}
function ProspectList({ data, mutate, busy }) {
  return (
    <div className="p-panel sl-directory">
      <div className="p-panel-title">
        <div>
          <h2>Companies to research</h2>
          <p>
            {num(data.catalogue.total)} Irish companies in the directory. Verify size and need before making a
            shortlist.
          </p>
        </div>
        <small>Ranked by sector and filing history</small>
      </div>
      {data.preview.map((a) => (
        <div className="sl-preview" key={a.key}>
          <span>
            <strong>{display(a)}</strong>
            <small>
              {a.sector} · {a.county || 'County unknown'}
            </small>
          </span>
          <small>{a.reason}</small>
          <button
            className="p-button plain"
            disabled={busy}
            onClick={() => mutate({ action: 'pick', key: a.key })}
          >
            <Plus size={14} /> Add account
          </button>
        </div>
      ))}
      {!data.preview.length && (
        <p className="p-pad">No further suggestions. Try another sector using Generate leads.</p>
      )}
      <Attribution cat={data.catalogue} />
    </div>
  )
}
function Generator({ data, mutate, busy }) {
  const [f, set] = useState(data.rule)
  const cat = data.catalogue
  if (cat.unavailable)
    return (
      <p className="p-error">
        Directory unavailable. Restore the CRO file or run npm run leads:refresh on the host.
      </p>
    )
  const props = (k) => ({ value: f[k], onChange: (e) => set({ ...f, [k]: e.target.value }) })
  return (
    <div className="p-panel p-pad sl-source">
      <div>
        <h2>Generate a research list</h2>
        <p>
          {num(cat.total)} companies · CRO records as of {fmt(cat.asOf)}. Categories follow registered
          activities and counties use the registered office. Directory coverage differs from market size.
        </p>
        {cat.stale && (
          <p className="p-error">
            Data is over a month old. Run the directory refresh before using new leads.
          </p>
        )}
        <div className="sl-fields">
          <label>
            Sector
            <select {...props('sector')}>
              <option value="">All sectors</option>
              {cat.sectors.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            County
            <select {...props('county')}>
              <option value="">All counties</option>
              {cat.counties.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Number to add
            <input type="number" min="1" max="100" {...props('limit')} />
          </label>
          <button
            disabled={busy}
            className="p-button"
            onClick={() => mutate({ action: 'generate', ...f, limit: Number(f.limit) })}
          >
            Generate list <ArrowRight size={16} />
          </button>
        </div>
        <p>
          Existing accounts and blocked companies are skipped. The tool does not infer a buyer, their budget
          or permission to contact them.
        </p>
      </div>
      <div className="sl-auto">
        <div className="p-label">Weekly list · {data.rule.enabled ? 'On' : 'Off'}</div>
        <p>
          {data.rule.enabled
            ? 'Next batch ' +
              fmt(data.rule.next) +
              ' · ' +
              data.rule.limit +
              ' companies · ' +
              (data.rule.sector || 'All sectors') +
              ' · ' +
              (data.rule.county || 'All counties') +
              '.'
            : 'Add a new batch automatically every seven days from the installed directory. No messages will be sent.'}
        </p>
        <button
          disabled={busy}
          className="p-button plain"
          onClick={() => mutate({ action: 'schedule', ...f, limit: +f.limit, enabled: true })}
        >
          {data.rule.enabled ? 'Update weekly list' : 'Start weekly list'}
        </button>
        {data.rule.enabled && (
          <button
            disabled={busy}
            className="p-text"
            onClick={() => mutate({ action: 'schedule', ...data.rule, enabled: false })}
          >
            Stop weekly list
          </button>
        )}
        {data.rule.last && (
          <p>
            Last batch {fmt(data.rule.last)} · {data.rule.added} added
          </p>
        )}
      </div>
    </div>
  )
}
function AccountTable({ data, open, go, status, setStatus }) {
  const [q, setQ] = useState(''),
    [page, setPage] = useState(0),
    [sector, setSector] = useState('')
  const choices = ['All accounts', 'Due', 'Blocked', ...stageOptions]
  const list = data.items.filter((a) => {
    const state = phase(a, data.day)
    return (
      (status === 'All accounts' ||
        (status === 'Due' ? due(a, data.day) : status === 'Blocked' ? a.blocked : state === status)) &&
      (!sector || a.sector === sector) &&
      [a.company, a.channel, a.sector, a.county, a.owner, a.key, a.plan, projects[a.project]]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase())
    )
  })
  const last = Math.max(0, Math.ceil(list.length / 25) - 1),
    index = Math.min(page, last)
  return (
    <div className="p-panel sl-accounts">
      <div className="sl-bar">
        <h2>
          Accounts <small>{num(list.length)}</small>
        </h2>
        <label className="sl-search">
          <Search size={16} />
          <input
            aria-label="Search accounts"
            value={q}
            placeholder="Company, county or owner"
            onChange={(e) => {
              setQ(e.target.value)
              setPage(0)
            }}
          />
        </label>
        <select
          value={sector}
          aria-label="Filter sector"
          onChange={(e) => {
            setSector(e.target.value)
            setPage(0)
          }}
        >
          <option value="">All sectors</option>
          {[...new Set(data.items.map((a) => a.sector).filter(Boolean))].sort().map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          aria-label="Filter stage"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(0)
          }}
        >
          {choices.map((x) => (
            <option key={x} value={x}>
              {label(x)}
            </option>
          ))}
        </select>
        {!data.rep && (
          <button
            disabled={!list.length}
            onClick={() => exportAccounts(list, data.catalogue, data.day)}
            className="p-text"
          >
            <Download size={15} />
            Export CSV
          </button>
        )}
      </div>
      <div className="sl-item sl-labels">
        <span>Business</span>
        <span>Stage</span>
        <span>Fee ex VAT</span>
        <span>Next step</span>
        <span>Owner</span>
      </div>
      {list.slice(index * 25, (index + 1) * 25).map((a) => (
        <button key={a.id} onClick={() => open(a.id)} className="sl-item">
          <span>
            <strong>{display(a)}</strong>
            <small>
              {[a.sector, a.county, a.channel !== 'Research' ? a.channel : ''].filter(Boolean).join(' · ') ||
                'Company research'}
            </small>
          </span>
          <span>
            <i className={'sl-tag ' + phase(a, data.day)}>{label(phase(a, data.day))}</i>
            {a.blocked && <small>Do not contact</small>}
          </span>
          <span>
            {a.fee ? eur(a.fee) : '—'}
            <small>{projects[a.project] || (a.plan ? a.plan + ' / month' : '')}</small>
          </span>
          <span>
            <small className={due(a, data.day) ? 'sl-due' : ''}>{a.due ? fmt(a.due) : ''}</small>
            {a.next || '—'}
          </span>
          <span>{a.owner || 'Unassigned'}</span>
          <ChevronRight size={16} />
        </button>
      ))}
      {!list.length && (
        <div className="p-pad">
          <p>No matching accounts.</p>
          <button
            className="p-text"
            onClick={() => {
              setQ('')
              setSector('')
              setStatus('All accounts')
            }}
          >
            Clear filters
          </button>
        </div>
      )}
      {last > 0 && (
        <div className="sl-bar">
          <button className="p-text" disabled={!index} onClick={() => setPage(index - 1)}>
            Previous
          </button>
          <small>
            Page {index + 1} of {last + 1}
          </small>
          <button className="p-text" disabled={index === last} onClick={() => setPage(index + 1)}>
            Next
          </button>
        </div>
      )}
      <Attribution cat={data.catalogue} />
    </div>
  )
}
function Incoming({ incoming, data, mutate, busy, openInbox }) {
  const [selected, set] = useState(null)
  return (
    <div className="p-panel sl-directory">
      <div className="p-panel-title">
        <div>
          <h2>Website enquiries</h2>
          <p>
            Review new requests before adding them to sales. One company can have one connected conversation.
            Handle support requests in the inbox.
          </p>
        </div>
      </div>
      {incoming.map((e) => (
        <div className="sl-preview" key={e.id}>
          <span>
            <strong>{e.company || e.name}</strong>
            <small>
              #{e.id} · {e.service || 'General enquiry'} · {e.status}
            </small>
          </span>
          {selected !== e.id ? (
            <>
              <span>
                {e.slot ? fmt(e.slot, true) + ' Irish time' : 'Written question'}
                <small>Received {fmt(e.createdAt)}</small>
              </span>
              <div className="sl-tools">
                <button className="p-text" onClick={() => openInbox(e.id)}>
                  Inbox <ArrowRight size={14} />
                </button>
                <button className="p-button plain" onClick={() => set(e.id)}>
                  Review
                </button>
              </div>
            </>
          ) : (
            <form
              className="sl-link"
              onSubmit={(ev) => {
                ev.preventDefault()
                const f = new FormData(ev.currentTarget)
                const a = data.items.find((x) => x.id === +f.get('id'))
                mutate({
                  action: 'incoming',
                  company: f.get('company'),
                  enquiryId: e.id,
                  id: a?.id,
                  revision: a?.revision,
                })
              }}
            >
              <label>
                Company name for a new account
                <input name="company" maxLength="160" defaultValue={e.company} />
              </label>
              <label>
                Or link an existing account
                <select name="id">
                  <option value="">Create new</option>
                  {data.items
                    .filter((a) => !a.enquiryId && !a.blocked && ['Research', 'Ready'].includes(a.stage))
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.company}
                      </option>
                    ))}
                </select>
              </label>
              <button className="p-button" disabled={busy}>
                Connect enquiry
              </button>
              <button className="p-text" type="button" onClick={() => set(null)}>
                Cancel
              </button>
            </form>
          )}
        </div>
      ))}
      {!incoming.length && (
        <p className="p-pad">
          No unlinked requests. Bookings made through a company’s invitation link appear directly in its
          account.
        </p>
      )}
    </div>
  )
}
function Booking({ a, data, invite, act, locked, openInbox }) {
  const days = [...new Set(data.slots.map((x) => x.slice(0, 10)))]
  const [day, changeDay] = useState(days[0] || '')
  const link = invite
    ? location.origin + '/book?service=' + encodeURIComponent(topicFor(a)) + '#invite=' + invite
    : ''
  const draft =
    'Thanks for asking about a call with Foldline. You can pick a free 30-minute slot here using the email we agreed.\n\n' +
    link +
    '\n\nIf useful, bring an example of a job that needed a second check, leaving out customer details. We can work through the cost and decide whether a change is worthwhile. If a call no longer suits, there’s no need to book.\n\nFoldline · ' +
    location.origin +
    '/privacy'
  return (
    <section className="p-panel p-pad sl-book">
      <h2>
        <CalendarDays size={21} /> Appointment
      </h2>
      {a.enquiryId && (
        <button className="p-text" onClick={() => openInbox(a.enquiryId)}>
          Open enquiry #{a.enquiryId} <ArrowRight size={14} />
        </button>
      )}
      {a.slot ? (
        <>
          <p>
            <strong>{fmt(a.slot, true)} · Irish time</strong>
            <br />
            {data.rep ? (
              <>
                {a.callName && a.callPhone && (
                  <>
                    <strong>{a.callName}</strong> · <a href={'tel:' + a.callPhone}>{a.callPhone}</a>
                    <br />
                  </>
                )}
                Check with the owner before calling. Ask them to change or cancel appointments.
              </>
            ) : (
              'Use the enquiry to manage this appointment. Log its outcome after the call.'
            )}
          </p>
        </>
      ) : a.blocked ? (
        <p>Sales contact has been blocked.</p>
      ) : a.stage !== 'Ready' || a.permission === 'Enquiry reply only' ? (
        <p>
          To arrange a call, record the buyer’s request, choose “Ready to reply” and save a dated next step. A
          written enquiry alone allows a reply about that request.
        </p>
      ) : (
        <>
          <p>
            Only arrange a call the buyer requested. Save changes before booking. All times are in Ireland.
          </p>
          {!a.hasEnquiry && (
            <>
              <button
                className="p-button plain"
                disabled={locked || !a.contact}
                onClick={() => act('invite')}
              >
                {a.inviteUntil ? 'Replace booking link' : 'Create booking link'}
              </button>
              {!a.contact && <p>Add the agreed work email first.</p>}
              {a.inviteUntil && (
                <>
                  <p>
                    Single use · expires {fmt(a.inviteUntil)}. Only the agreed email is accepted. Replacing a
                    link invalidates the previous one.
                  </p>
                  {link && (
                    <>
                      <label>
                        Reply for review
                        <textarea rows="9" readOnly value={draft} />
                      </label>
                      <CopyText text={draft} />
                      <CopyText text={link} label="Copy link" />
                      <p>Share privately. No email was sent. Copy before leaving this record.</p>
                    </>
                  )}
                  <button className="p-text danger" disabled={locked} onClick={() => act('revoke')}>
                    Revoke booking link
                  </button>
                </>
              )}
            </>
          )}
          {a.hasEnquiry && !a.hasPhone ? (
            <p>There is no call-back number on this enquiry. Ask the client to book through the website.</p>
          ) : (
            <details open={!!a.hasEnquiry}>
              <summary>Book an agreed time</summary>
              {days.length ? (
                <form
                  key={a.id}
                  onSubmit={(e) => {
                    e.preventDefault()
                    const f = new FormData(e.currentTarget)
                    act('book', {
                      name: f.get('name'),
                      phone: f.get('phone'),
                      slot: f.get('slot'),
                      confirmed: f.has('confirmed'),
                    })
                  }}
                >
                  {!a.hasEnquiry && (
                    <>
                      <label>
                        Contact name
                        <input name="name" required maxLength={100} />
                      </label>
                      <label>
                        Call-back number
                        <input type="tel" name="phone" required maxLength={32} />
                      </label>
                    </>
                  )}
                  <label>
                    Day
                    <select value={day} onChange={(e) => changeDay(e.target.value)}>
                      {days.map((d) => (
                        <option key={d} value={d}>
                          {fmt(d)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Time in Ireland
                    <select name="slot" key={day} required defaultValue="">
                      <option disabled value="">
                        Select a time
                      </option>
                      {data.slots
                        .filter((s) => s.startsWith(day))
                        .map((x) => (
                          <option key={x} value={x}>
                            {fmt(x, true).slice(-5)}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="sl-check">
                    <input type="checkbox" name="confirmed" required />
                    The buyer agreed this time and has the privacy notice.
                  </label>
                  <button disabled={locked || (!a.contact && !a.hasEnquiry)} className="p-button">
                    Book agreed call
                  </button>
                  <small>Confirm directly with the buyer. No automatic email is sent.</small>
                </form>
              ) : (
                <p>No open slots. Check Schedule.</p>
              )}
            </details>
          )}
        </>
      )}
    </section>
  )
}

function Account({ a, data, mutate, invite, busy, back, openInbox, error, notice, refresh }) {
  const [x, set] = useState(a)
  const [confirm, setConfirm] = useState(false)
  const dirty = JSON.stringify(x) !== JSON.stringify(a)
  const today = data.day
  const assignedRep = !!data.rep
  const closed =
    ['Lost', 'Ended'].includes(a.stage) ||
    (a.stage === 'Signed' && !!a.project) ||
    (assignedRep && (a.blocked || ['Proposal', 'Signed'].includes(a.stage)))
  const frozen = assignedRep && ['Proposal', 'Signed', 'Ended'].includes(a.stage)
  const signed = x.stage === 'Signed',
    ending = ['Lost', 'Ended'].includes(x.stage)
  const showAgree = signed || (x.stage === 'Held' && a.stage !== 'Held')
  const stageList =
    closed || (assignedRep && a.stage === 'Qualified')
      ? [a.stage]
      : a.stage === 'Signed'
        ? ['Signed', a.start > today ? 'Lost' : 'Ended']
        : [
            ...new Set([
              a.stage,
              ...(a.stage === 'Research' ? ['Ready'] : []),
              ...(['Ready', 'Booked'].includes(a.stage) ? ['Held'] : []),
              ...({ Held: ['Qualified'], Qualified: ['Proposal'], Proposal: ['Signed'] }[a.stage] || []),
              'Lost',
            ]),
          ]
  const edit = (key, value) => {
    const changes = { [key]: value }
    if (key === 'stage') {
      setConfirm(false)
      if (!x.due) changes.due = today
      if (value !== a.stage)
        changes.next =
          {
            Ready: 'Agree the day and time',
            Held: 'Confirm the cost and decision process',
            Qualified: assignedRep ? 'Owner to review scope and pricing' : 'Arrange a review of the proposal',
            Proposal: 'Confirm the decision date',
            Signed: 'Review delivery and value',
            Lost: '',
            Ended: '',
          }[value] || x.next
      if (['Lost', 'Ended'].includes(value)) changes.due = ''
    }
    if (key === 'service') {
      delete changes.service
      changes.plan = Object.hasOwn(rates, value) ? value : ''
      changes.project = Object.hasOwn(projects, value) ? value : ''
      changes.fee = Number(rates[value] || data.prices[value] || 0)
    }
    if (key === 'permission' && value === 'Unverified')
      Object.assign(changes, { contact: '', proof: '', agreedOn: '' })
    if (key === 'permission' && value !== 'Unverified' && !x.agreedOn) changes.agreedOn = today
    if (key === 'start' && !x.project && value && !x.end && Number.isFinite(Date.parse(value))) {
      const d = new Date(value)
      d.setUTCFullYear(d.getUTCFullYear() + 1)
      d.setUTCDate(d.getUTCDate() - 1)
      changes.end = d.toISOString().slice(0, 10)
    }
    set({ ...x, ...changes })
  }
  const props = (key, numeric = false) => ({
    name: key,
    value: x[key],
    onChange: (e) =>
      edit(key, numeric ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value),
  })
  const entry = (k, t, extra = {}) => (
    <label>
      {t}
      <input {...props(k, extra.type === 'number')} {...extra} />
    </label>
  )
  const select = (k, t, options) => (
    <label>
      {t}
      <select {...props(k)}>
        {options.map((v) => (
          <option value={v} key={v}>
            {label(v) || 'Choose a service'}
          </option>
        ))}
      </select>
    </label>
  )
  const act = (action, fields = {}) => mutate({ action, id: a.id, revision: a.revision, ...fields })
  const abandon = () => !dirty || window.confirm('Discard these unsaved changes?')
  const name = display(a)
  const prompt =
    a.sector === 'Logistics'
      ? 'When was a docket last missing or short? How did accounts find out?'
      : a.sector === 'Wholesale'
        ? 'What happens when the pack size on an order is unclear?'
        : a.sector === 'Food production'
          ? 'When an order changes, how does dispatch check what was packed?'
          : 'Which task do people have to enter or check twice?'
  useEffect(() => {
    if (!dirty) return
    const warn = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  return (
    <>
      <div className="sl-bar sl-back">
        <button className="p-text" onClick={() => abandon() && back()}>
          <ArrowLeft size={16} />
          All accounts
        </button>
        <button className="p-text" disabled={busy} onClick={() => abandon() && refresh()}>
          <RefreshCw size={15} />
          Refresh account
        </button>
      </div>
      <div className="sl-title">
        <h1>{name}</h1>
        <i className={'sl-tag ' + phase(a, today)}>{a.blocked ? 'Do not contact' : label(phase(a, today))}</i>
      </div>
      <p>
        {[a.sector, a.county, a.source].filter(Boolean).join(' · ')}{' '}
        {a.key && (
          <a href={a.sourceUrl} target="_blank" rel="noreferrer">
            Check CRO #{a.key.slice(4)} ↗
          </a>
        )}
      </p>
      {notice && (
        <p className="sl-success" role="status">
          {notice}
        </p>
      )}
      {assignedRep && (a.stage === 'Qualified' || frozen) && (
        <div className="p-panel p-pad rep-context">
          {frozen
            ? 'The owner is handling the commercial terms. This record is read-only.'
            : 'Handed to the owner for review. Keep the agreed next step and evidence up to date.'}
        </div>
      )}
      <div className="sl-record">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            act('save', { changes: { ...x, confirmed: confirm } })
          }}
        >
          <fieldset className="p-panel p-pad" disabled={closed || busy}>
            <h2>Next step</h2>
            <div className="sl-fields">
              {select('stage', 'Sales stage', stageList)}
              {select('channel', 'How we met', channels)}
              {entry('owner', 'Account owner', { maxLength: 80, readOnly: !!a.repId })}
              {entry('due', 'Follow-up date', { type: 'date' })}
            </div>
            {entry('next', 'Agreed action', { maxLength: 240 })}
            {ending && entry('reasonLost', 'Reason for closing', { required: true, maxLength: 300 })}
            <hr />
            <h2>Contact permission</h2>
            <p>
              A listing is a starting point for research. Record what the buyer requested and when. A referral
              alone does not give permission.
            </p>
            {!a.blocked ? (
              <>
                <div className="sl-fields">
                  {select(
                    'permission',
                    'Permission',
                    a.permission === 'Enquiry reply only' ? [...permissions, a.permission] : permissions,
                  )}
                  {x.permission !== 'Unverified' &&
                    entry('agreedOn', 'Agreed on', { type: 'date', max: today, required: true })}
                </div>
                {x.permission !== 'Unverified' && (
                  <>
                    {entry('proof', 'Evidence and scope', {
                      maxLength: 300,
                      required: true,
                      placeholder: 'Request date, channel and what the buyer asked for',
                    })}
                    {entry('contact', 'Agreed work email', { type: 'email', maxLength: 254 })}
                  </>
                )}
              </>
            ) : (
              <p>Further sales contact is blocked. Use the inbox for necessary service replies.</p>
            )}
            <hr />
            <h2>Business case</h2>
            <p>Use the buyer’s own words. Confirm the figures before preparing a proposal.</p>
            {entry('problem', 'What happened last time?', { maxLength: 500, placeholder: prompt })}
            {entry('impact', 'Who was affected and what did it cost?', { maxLength: 500 })}
            {entry('decision', 'Who approves it, and by when?', { maxLength: 250 })}
            <div className="sl-fields">
              <label>
                Proposed service
                <select
                  name="plan"
                  value={x.project || x.plan}
                  onChange={(e) => edit('service', e.target.value)}
                  disabled={a.stage === 'Signed'}
                >
                  <option value="">Choose a service</option>
                  <optgroup label="One-off project">
                    {Object.entries(projects).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Monthly service">
                    {Object.keys(rates).map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </optgroup>
                </select>
              </label>
              {entry('fee', x.project ? 'One-off fee (€)' : 'Monthly recurring fee (€)', {
                readOnly: assignedRep,
                type: 'number',
                min: 0,
                max: 1000000,
                required: true,
              })}
              {entry('value', 'Annual benefit after checks (€)', {
                type: 'number',
                min: 0,
                max: 1000000000,
                required: true,
              })}
              {entry('extras', 'Other first-year costs (€)', {
                type: 'number',
                min: 0,
                max: 1000000000,
                required: true,
              })}
            </div>
            {x.project && (
              <div className="sl-fit">
                <strong>
                  {projects[x.project]} · {eur(x.fee)} ex VAT
                </strong>
                <p>
                  Including other first-year costs, compare {eur(Number(x.fee) + Number(x.extras))} with the
                  buyer’s estimate of {eur(x.value)}. This project does not count towards recurring revenue.
                </p>
                {x.value < Number(x.fee) + Number(x.extras) && (
                  <small>
                    Check existing tools first. Record the buyer’s reason for any exception in the notes.
                  </small>
                )}
              </div>
            )}
            {x.plan && (
              <div className="sl-fit">
                <strong>
                  {x.value >= threshold(x) && x.fee
                    ? 'Worth testing with the buyer'
                    : 'Consider a smaller project'}
                </strong>
                <p>
                  Annual service {eur(x.fee * 12)} · first year {eur(x.fee * 12 + Number(x.extras))}. Aim for
                  at least {eur(threshold(x))} of value. Count useful staff time separately from cash.
                </p>
                {x.value < threshold(x) && (
                  <small>
                    Discuss an existing tool or one-off build first. Document any agreed exception in the
                    notes.
                  </small>
                )}
              </div>
            )}
            <hr />
            <h2>Supplier comparison</h2>
            <label>
              Alternative under consideration
              <select {...props('rival')}>
                <option value="">None discussed</option>
                {data.battlecards.map((c) => (
                  <option key={c.name}>{c.name}</option>
                ))}
              </select>
            </label>
            <Comparison card={data.battlecards.find((c) => c.name === x.rival)} />
            {entry('evaluation', 'What would change the buyer’s decision?', { maxLength: 480 })}
            <label>
              Team notes
              <textarea
                {...props('notes')}
                maxLength={2400}
                rows="3"
                placeholder="Evidence, objections, risks and the customer’s preferred next step"
              />
            </label>
            <small>
              Sales notes and permission evidence are visible to the owner and any rep assigned to this
              account. Keep private details out.
            </small>
            {!assignedRep && (signed || a.stage === 'Ended') && (
              <>
                <hr />
                <h2>{x.project ? 'One-off order' : 'Recurring contract'}</h2>
                <p>
                  {x.project
                    ? 'Only record an accepted order. Payment is tracked separately.'
                    : 'Use agreed recurring fees excluding VAT and one-offs. The service counts automatically between these dates.'}
                </p>
                {entry('reference', 'Unique contract reference', { required: true, maxLength: 100 })}
                <div className="sl-fields">
                  {entry('start', x.project ? 'Accepted on' : 'Service start', {
                    type: 'date',
                    required: true,
                    max: x.project ? today : undefined,
                  })}
                  {!x.project && entry('end', 'Last service day', { type: 'date', required: true })}
                </div>
              </>
            )}
            {showAgree && !closed && (
              <label className="sl-check">
                <input
                  type="checkbox"
                  checked={confirm}
                  onChange={(e) => setConfirm(e.target.checked)}
                  required
                />
                {signed
                  ? x.project
                    ? 'I checked the accepted order and fee.'
                    : 'I checked the signed agreement and recurring fees.'
                  : 'I confirm a discovery conversation took place.'}
              </label>
            )}
          </fieldset>
          {!closed && (
            <div className="sl-save p-panel">
              {error ? (
                <div className="p-error" role="alert">
                  {error}
                </div>
              ) : (
                <small>{dirty ? 'Unsaved changes' : notice || 'Changes stay private to your team.'}</small>
              )}
              <button className="p-button" disabled={busy || !dirty}>
                <Check size={16} />
                Save account
              </button>
            </div>
          )}
        </form>
        <aside>
          <Booking
            a={a}
            data={data}
            invite={invite}
            act={act}
            locked={busy || dirty}
            openInbox={(id) => abandon() && openInbox(id)}
          />
          {dirty && <p>Save changes to enable booking actions.</p>}
          <div className="p-panel p-pad sl-coach">
            <div className="p-label">Conversation guide</div>
            <h3>{prompt}</h3>
            <p>
              {a.stage === 'Research'
                ? 'Verify the sector and find a relevant introduction. Ask the introducer to check whether the buyer wants to speak first.'
                : a.stage === 'Signed'
                  ? 'Agree a baseline. Review exceptions, net time and costs together before discussing an expansion.'
                  : 'Compare the cost of leaving things alone with the smallest useful change. Ask who can time ten jobs and when you can review the result.'}
            </p>
            <a href="/managed#managed-check" target="_blank" className="p-text" rel="noreferrer">
              Test the business case <ArrowUpRight size={16} />
            </a>
          </div>
          <div className="p-panel p-pad">
            <h3>Account history</h3>
            {Object.entries(a.history).map(([k, v]) => (
              <div className="sl-rule" key={k}>
                <span>{label(k)}</span>
                <small>{fmt(v)}</small>
              </div>
            ))}
            {a.key && (
              <p>
                Research score {a.score}/100
                <br />
                {a.reason}
              </p>
            )}
            <small>
              Created from {a.source} · {fmt(a.asOf)}
            </small>
          </div>
          {(!a.blocked || !assignedRep) && (
            <div className="p-panel p-pad sl-actions">
              {!a.blocked && (
                <button
                  className="p-text danger"
                  disabled={busy}
                  onClick={() =>
                    window.confirm(
                      'Block further sales contact, clear stored permission and revoke invitations? This also blocks matching addresses. Existing appointments and contracts remain.',
                    ) && act('block')
                  }
                >
                  <CircleOff size={16} />
                  Do not contact
                </button>
              )}
              {!assignedRep && (
                <button
                  className="p-text danger"
                  disabled={busy}
                  onClick={() =>
                    window.confirm(
                      'Delete the sales record and remove its value from reporting? The inbox, appointments and any contact restriction will remain.',
                    ) && act('delete')
                  }
                >
                  <Trash2 size={16} />
                  Delete sales record
                </button>
              )}
            </div>
          )}
          {closed && error && (
            <p role="alert" className="p-error">
              {error}
            </p>
          )}
        </aside>
      </div>
    </>
  )
}

export default function Sales({ request, enquiries, onSync, openInbox, rep = null }) {
  const [refreshKey, reload] = useState(0)
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [busy, wait] = useState(false),
    [selected, select] = useState(null),
    [notice, notify] = useState(''),
    [tab, setTab] = useState(!rep && location.hash === '#team' ? 'Team' : 'Pipeline'),
    [panel, setPanel] = useState(''),
    [status, setStatus] = useState('All accounts')
  const lock = useRef(false)
  const top = () => window.scrollTo({ top: 0, behavior: 'instant' })
  function show(id) {
    select(id)
    setData((prev) => (prev?.invite ? { ...prev, invite: undefined } : prev))
    setPanel('')
    setError('')
    notify('')
    top()
  }
  function go(k) {
    setTab(k === 'plan' ? 'Revenue plan' : 'Pipeline')
    setPanel('')
    setStatus(k === 'plan' ? 'All accounts' : k)
  }
  async function load(input) {
    if (lock.current) return
    lock.current = true
    wait(true)
    setError('')
    notify('')
    try {
      const next = await request(rep ? '/api/admin/rep/sales' : url, input ? 'POST' : 'GET', input)
      if (rep && next.rep?.id !== rep.id) {
        window.dispatchEvent(new Event('sessionexpired'))
        return
      }
      setData(next)
      if (!input) reload((k) => k + 1)
      const op = input?.action
      if (input) {
        if (['incoming', 'book', 'delete'].includes(op)) onSync()
        if (op === 'assign') {
          setTab('Team')
          notify(
            next.assigned +
              ' account' +
              (next.assigned === 1 ? '' : 's') +
              ' transferred. Outstanding invitations revoked.',
          )
        } else if (op === 'generate') {
          setTab('Pipeline')
          setStatus('All accounts')
          setPanel('')
          notify(
            next.ids.length
              ? num(next.ids.length) + ' new research accounts added. No messages sent.'
              : 'No more matches in that selection. Try another sector or county.',
          )
        } else if (op === 'schedule')
          notify(
            next.rule.enabled ? 'Weekly list set for ' + fmt(next.rule.next) + '.' : 'Weekly list stopped.',
          )
        else if (op === 'delete') {
          select(null)
          notify('Sales record deleted.')
        } else {
          select(next.id)
          notify(
            {
              add: 'Account added.',
              pick: 'Added for research. Verify the company before contacting anyone.',
              incoming: 'Enquiry connected.',
              save: 'Account saved.',
              book: 'Call booked in the team diary. Confirm directly with the buyer.',
              block: 'Further sales contact blocked.',
              invite: 'Booking link created. Share only with the agreed contact.',
              revoke: 'Booking link revoked.',
            }[op] || 'Saved.',
          )
        }
        if (op !== 'schedule') setPanel('')
        top()
      }
    } catch (e) {
      if (rep && e.status === 404) {
        select(null)
        setData(null)
      }
      setError(e.message || 'Could not reach the sales workspace.')
    } finally {
      lock.current = false
      wait(false)
    }
  }
  useEffect(() => {
    load()
  }, [])
  if (!data)
    return (
      <div className="p-pad">
        <p role="status">{error || 'Loading the sales workspace…'}</p>
        {error && (
          <button className="p-button" onClick={() => load()}>
            Try again
          </button>
        )}
      </div>
    )
  const a = data.items.find((x) => x.id === selected)
  const connected = new Set(data.items.map((item) => item.enquiryId))
  const incoming = enquiries.filter((e) => !connected.has(e.id) && !['Won', 'Closed'].includes(e.status))
  const stats = summary(data.items, data.day)
  if (a)
    return (
      <div className="sales">
        <Account
          key={a.id + '-' + a.revision + '-' + refreshKey}
          a={a}
          data={data}
          busy={busy}
          error={error}
          invite={data.id === a.id ? data.invite : undefined}
          notice={notice}
          mutate={load}
          openInbox={openInbox}
          back={() => {
            show(null)
            setTab('Pipeline')
            setStatus('All accounts')
          }}
          refresh={() => {
            load()
            onSync()
          }}
        />
      </div>
    )
  return (
    <div className="sales">
      <div className="p-heading">
        <div>
          <span className="p-label">{rep ? 'Ireland · ' + rep.name : 'Ireland · 2027'}</span>
          <h1>{rep ? 'My sales' : 'Sales'}</h1>
        </div>
        <div className="sl-tools">
          <button
            className="p-bare"
            aria-label="Refresh sales"
            disabled={busy}
            onClick={() => {
              load()
              onSync()
            }}
          >
            <RefreshCw size={17} />
          </button>
          <button className="p-button plain" onClick={() => setPanel(panel === 'add' ? '' : 'add')}>
            <Plus size={16} />
            Add account
          </button>
          {!rep && (
            <button className="p-button" onClick={() => setPanel(panel === 'generate' ? '' : 'generate')}>
              <ListFilter size={16} />
              Generate leads
            </button>
          )}
        </div>
      </div>
      <div className="sl-tabs">
        {(rep
          ? ['Pipeline', 'Funnel', 'Pitch kit', 'Call guide']
          : ['Pipeline', 'Incoming', 'Team', 'Funnel', 'Revenue plan', 'Pitch kit', 'Call guide']
        ).map((v) => (
          <button
            key={v}
            aria-pressed={tab === v}
            onClick={() => {
              setTab(v)
              if (!rep) history.replaceState(null, '', v === 'Team' ? '/admin/sales#team' : '/admin/sales')
              setPanel('')
              setError('')
              notify('')
            }}
          >
            {v}
            {v === 'Incoming' && incoming.length > 0 ? ' (' + incoming.length + ')' : ''}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="p-error">
          {error}
        </p>
      )}
      {notice && (
        <p className="sl-success" role="status">
          {notice}
        </p>
      )}
      {panel === 'generate' && <Generator data={data} mutate={load} busy={busy} />}
      {panel === 'add' && (
        <form
          className="p-panel p-pad sl-add"
          onSubmit={(e) => {
            e.preventDefault()
            load({ action: 'add', ...Object.fromEntries(new FormData(e.currentTarget)) })
          }}
        >
          <label>
            Business name
            <input required name="company" maxLength="160" />
          </label>
          <label>
            Source
            <select name="channel">
              {channels.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Sector
            <input name="sector" maxLength="70" />
          </label>
          <label>
            County
            <input name="county" maxLength="50" />
          </label>
          <button disabled={busy} className="p-button">
            Create account
          </button>
        </form>
      )}
      {tab === 'Team' && !rep && <Team data={data} request={request} load={load} busy={busy} show={show} />}
      {tab === 'Pitch kit' && <PitchKit data={data} />}
      {tab === 'Funnel' && <Funnel data={data} show={show} />}
      {tab === 'Pipeline' && rep && <Today data={data} stats={stats} go={go} show={show} change={setTab} />}
      {!rep && (tab === 'Pipeline' || tab === 'Revenue plan') && (
        <Metrics stats={stats} data={data} go={go} />
      )}
      {tab === 'Pipeline' &&
        (data.items.length ? (
          <AccountTable data={data} open={show} status={status} setStatus={setStatus} />
        ) : rep ? null : (
          <ProspectList data={data} mutate={load} busy={busy} />
        ))}
      {tab === 'Incoming' && (
        <Incoming incoming={incoming} data={data} mutate={load} busy={busy} openInbox={openInbox} />
      )}
      {tab === 'Revenue plan' && <Revenue data={data} stats={stats} />}
      {tab === 'Call guide' && <Guide />}
    </div>
  )
}
