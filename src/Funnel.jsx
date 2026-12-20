import React, { useState } from 'react'
import { ArrowUpRight, ArrowRight } from 'lucide-react'
import { phase, goals, channels, summary } from './sales-plan'
const format = (n) => '€' + n.toLocaleString('en-IE')
const steps = [
  ['Research', 'Research', 'Check the company, its current process and a suitable introduction.'],
  ['Ready', 'Ready to reply', 'Check the scope of the request. Offer a specific next step.'],
  ['Booked', 'Call booked', 'Check the Irish diary and prepare the sample job.'],
  ['Held', 'Call held', 'Confirm the problem, cost, buyer and decision date.'],
  ['Qualified', 'Qualified', 'Hand the business case to the owner for a scope and capacity check.'],
  ['Proposal', 'Proposal', 'The owner confirms terms, decision date and handover.'],
  ['Signed', 'Signed', 'Check the agreement and arrange the first review with delivery.'],
]
export function Today({ data, stats, go, show, change }) {
  const calls = data.items
    .filter((a) => a.slot && !a.blocked && phase(a, data.day) === 'Booked' && Date.parse(a.slot) > Date.now())
    .sort((a, b) => a.slot.localeCompare(b.slot))
  const due = data.items
    .filter(
      (a) =>
        !a.blocked && a.due && a.due <= data.day && !['Won', 'Lost', 'Ended'].includes(phase(a, data.day)),
    )
    .sort((a, b) => a.due.localeCompare(b.due))[0]
  const handovers = data.items.filter((a) => a.stage === 'Qualified' && !a.blocked).length
  const next = due || calls[0]
  return (
    <>
      <div className="sl-kpis p-panel">
        {[
          ['Due', 'Due today or earlier', stats.due, 'Review follow-ups'],
          ['Booked', 'Upcoming calls', calls.length, 'Check the diary'],
          ['Qualified', 'With the owner', handovers, 'Qualified accounts'],
          ['All accounts', 'My accounts', data.items.length, 'All stages'],
        ].map(([filter, title, value, hint]) => (
          <button key={filter} onClick={() => go(filter)}>
            <span>
              {title}
              <ArrowUpRight size={14} />
            </span>
            <strong>{value}</strong>
            <small>{hint}</small>
          </button>
        ))}
      </div>
      {next ? (
        <button className="p-panel rep-next" onClick={() => show(next.id)}>
          <span className="p-label">Next up</span>
          <strong>{next.company}</strong>
          <span>{next.next || 'Review this account'}</span>
          <ArrowRight size={18} />
        </button>
      ) : (
        <div className="p-panel p-pad rep-ready">
          <div>
            <h2>{data.items.length ? 'No follow-ups due' : 'Your sales workspace is ready'}</h2>
            <p>
              {data.items.length
                ? 'Practise an objection or prepare a sample job for your next conversation.'
                : 'The owner can assign companies. You can also add a referral to your own list. Check permission before contacting anyone.'}
            </p>
            <button className="p-text" onClick={() => change('Pitch kit')}>
              Practise the pitch <ArrowRight size={16} />
            </button>
          </div>
          <img src="/art/scanner.webp" width="146" height="146" alt="" />
        </div>
      )}
    </>
  )
}
export default function Funnel({ data, show }) {
  const [channel, setChannel] = useState('')
  const [who, setWho] = useState('')
  const [which, setWhich] = useState('Research')
  const [outcome, setOutcome] = useState('all')
  const rows = data.items.filter(
    (a) => (!channel || a.channel === channel) && (!who || String(a.repId || 'owner') === who),
  )
  const stats = summary(rows, data.day)
  const individual = !!data.rep || (!!who && who !== 'owner')
  const members = rows.filter((a) => a.history[which])
  const active = members.filter((a) => !a.blocked && a.stage === which && phase(a, data.day) !== 'Ended')
  const list = outcome === 'open' ? active : members
  const missed = rows.filter((a) => a.stage === 'Lost')
  return (
    <section className="funnel">
      <div className="p-panel p-pad">
        <div className="f-head">
          <h2>Sales funnel</h2>
          {!data.rep && (
            <select aria-label="Filter representative" value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="">All representatives</option>
              <option value="owner">Foldline only</option>
              {data.reps.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} · {r.email}
                </option>
              ))}
            </select>
          )}
          <select aria-label="Filter source" value={channel} onChange={(e) => setChannel(e.target.value)}>
            <option value="">All sources</option>
            {channels.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <p>
          First milestones on currently assigned accounts, including one-off projects. Select a row to see the
          companies and the next step. A call can happen without a diary booking.
        </p>
        <div className="f-bars">
          {steps.map(([key, title]) => {
            const count = rows.filter((a) => a.history[key]).length
            const share = rows.length ? Math.round((count * 100) / rows.length) : 0
            return (
              <button
                key={key}
                aria-pressed={key === which}
                onClick={() => {
                  setWhich(key)
                  setOutcome('all')
                }}
              >
                <span>{title}</span>
                <span className="f-bar">
                  <i style={{ width: share + '%' }} />
                </span>
                <strong>{count}</strong>
                <small>{rows.length ? share + '%' : '—'}</small>
              </button>
            )
          })}
        </div>
        <div className="f-totals">
          <div>
            <small>Active recurring ARR</small>
            <strong>{format(stats.arr)}</strong>
          </div>
          <div>
            <small>One-off orders signed</small>
            <strong>{format(stats.projectWon)}</strong>
          </div>
          <div>
            <small>Open one-off quotes</small>
            <strong>{format(stats.projectProposed)}</strong>
          </div>
          <div>
            <small>Lost opportunities</small>
            <strong>{missed.length}</strong>
          </div>
        </div>
      </div>
      <div className="p-panel p-pad">
        <div className="f-head">
          <h2>{steps.find((s) => s[0] === which)[1]}</h2>
          <select aria-label="Milestone status" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
            <option value="all">Reached · {members.length}</option>
            <option value="open">Still here · {active.length}</option>
          </select>
        </div>
        <p>{steps.find((s) => s[0] === which)[2]}</p>
        {list.slice(0, 20).map((a) => (
          <button className="f-record" key={a.id} onClick={() => show(a.id)}>
            <strong>{a.company}</strong>
            <span>{a.blocked ? 'Do not contact' : phase(a, data.day)}</span>
            <ArrowRight size={16} />
          </button>
        ))}
        {!list.length && <small>No accounts in this selection.</small>}
        {list.length > 20 && <small>Showing the last 20 updated. Search all accounts in Pipeline.</small>}
      </div>
      <div className="p-panel p-pad">
        <h2>2027 acquisition plan</h2>
        <p>
          Illustrative targets for {individual ? 'one of four sellers' : 'the whole team'} over 40 selling
          weeks. One-off projects are excluded from qualification, proposals and recurring starts below.
        </p>
        <div className="f-goals">
          {Object.entries(goals).map(([stage, total]) => (
            <div key={stage}>
              <small>{stage === 'Live' ? 'Started' : stage}</small>
              <strong>
                {stats.progress[stage]} <small>/ {total / (individual ? 4 : 1)}</small>
              </strong>
            </div>
          ))}
        </div>
        <small>
          Figures reflect the filters above and all recorded dates. Reassignment moves the account and its
          history. This view does not calculate commission.
        </small>
      </div>
    </section>
  )
}
