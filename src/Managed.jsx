import React, { useState } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight, RotateCcw } from 'lucide-react'
import { rates } from './sales-plan'
import './managed.css'

const plans = [
  ['Core', 1, 20, 'Monthly', 'Match signed delivery dockets to orders and flag missing items for dispatch.'],
  [
    'Scale',
    3,
    40,
    'Fortnightly',
    'Connect the order desk, warehouse and accounts so a short delivery can be put right before billing.',
  ],
  [
    'Partner',
    6,
    70,
    'Weekly',
    'Manage bookings, job sheets, stock checks and billing across several depots.',
  ],
]
const fields = [
  ['jobs', 'Jobs a month', 1000000],
  ['minutes', 'Minutes saved per job', 480],
  ['cost', 'Staff cost per hour (€)', 1000],
  ['extras', 'Other first-year costs (€)', 10000000],
]
const sample = { jobs: '5000', minutes: '4', cost: '30', extras: '6000' }
const format = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
})
const euro = (n) => format.format(n)
const book = (plan) => '/book?service=' + encodeURIComponent('Managed ' + plan)

function ValueCheck() {
  const [plan, choose] = useState('Core')
  const [figures, edit] = useState(sample)
  const invalid = fields
    .filter(([key, , max]) => {
      const n = Number(figures[key])
      return !figures[key].trim() || !Number.isInteger(n) || n < 0 || n > max
    })
    .map(([key]) => key)
  const { jobs, minutes, cost, extras } = figures
  const yearly = rates[plan] * 12
  const benefit = (Number(jobs) * Number(minutes) * Number(cost) * 12) / 60
  const minimum = yearly * 2 + Number(extras)
  const worthChecking = benefit >= minimum

  return (
    <section className="wrap section ms-check" id="managed-check">
      <div className="label mono">First-year estimate</div>
      <h2>
        Would the work justify the fee<em>?</em>
      </h2>
      <p className="pricing-intro">
        Imagine a distributor handling 5,000 dockets a month. Use the sample figures or try your own. Count
        only the time left over after staff check the work. Your figures stay on this page.
      </p>
      <div className="ms-grid">
        <div className="ms-inputs">
          <label>
            Service plan
            <select value={plan} onChange={(event) => choose(event.target.value)}>
              {plans.map(([name]) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          {fields.map(([key, label, max]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                step="1"
                inputMode="numeric"
                min="0"
                max={max}
                value={figures[key]}
                aria-invalid={invalid.includes(key)}
                aria-describedby={invalid.includes(key) ? 'ms-error-' + key : undefined}
                onChange={(event) => edit({ ...figures, [key]: event.target.value })}
              />
              {invalid.includes(key) && (
                <small id={'ms-error-' + key}>
                  Enter a whole number from 0 to {max.toLocaleString('en-IE')}.
                </small>
              )}
            </label>
          ))}
          <p className="fine">
            Include set-up, staff training, hosting, licences and AI usage in your other costs. Use figures
            before VAT.
          </p>
          <button
            className="textlink"
            onClick={() => {
              edit(sample)
              choose('Core')
            }}
          >
            <RotateCcw size={15} /> Reset sample
          </button>
        </div>
        <div className="ms-result" aria-live="polite" aria-atomic="true">
          <div className="mono">{plan} / First year</div>
          {invalid.length ? (
            <p>Check the highlighted figures to see your estimate.</p>
          ) : (
            <>
              <dl>
                <div>
                  <dt>Value of time freed up</dt>
                  <dd>{euro(benefit)}</dd>
                </div>
                <div>
                  <dt>12 months of service</dt>
                  <dd>{euro(yearly)}</dd>
                </div>
                <div>
                  <dt>Total cost with extras</dt>
                  <dd>{euro(yearly + Number(extras))}</dd>
                </div>
                <div>
                  <dt>Our suggested minimum benefit</dt>
                  <dd>{euro(minimum)}</dd>
                </div>
              </dl>
              <h3>{worthChecking ? 'Worth a closer look.' : 'Consider a smaller project.'}</h3>
              <p>
                {worthChecking
                  ? 'Try timing ten jobs first. Can you use those hours for other work or reduce overtime?'
                  : 'On these figures, check what your existing software can do before committing to a monthly plan.'}
              </p>
              {worthChecking ? (
                <a className="textlink" href={book(plan)}>
                  Discuss {plan} on a free call <ArrowUpRight size={16} />
                </a>
              ) : (
                <a className="textlink" href="/#pricing">
                  Compare one-off prices <ArrowRight size={16} />
                </a>
              )}
            </>
          )}
        </div>
      </div>
      <div className="ms-method">
        <h3>How to read the estimate</h3>
        <p>
          We multiply jobs a month by minutes saved, divide by 60, then multiply by the hourly cost and 12
          months. The result values staff time. Cash savings depend on what changes in practice.
        </p>
        <p>
          To allow for quieter months and extra checks, we suggest looking for an annual benefit of at least
          twice the annual service fee plus the other first-year costs. This is a rule of thumb. We’d check
          the figures together before recommending a plan.
        </p>
      </div>
    </section>
  )
}

export function Managed() {
  return (
    <div className="managed">
      <section className="wrap detail-hero">
        <div>
          <div className="label mono">Managed AI &amp; software</div>
          <h1>
            Keep the orders moving<em>.</em>
          </h1>
          <p>
            A new order form can leave orders stuck in an inbox. We monitor the software you rely on, fix
            problems and show your team what still needs a decision.
          </p>
          <p className="term-note">
            From {euro(rates.Core)} a month for 12 months ({euro(12 * rates.Core)} ex VAT). Set-up and usage
            cost extra. <a href="/#pricing">For a one-off job, see project fees.</a>
          </p>
          <div className="detail-actions">
            <a className="button orange" href="#managed-plans">
              Compare plans <ArrowDown size={17} />
            </a>
            <a className="textlink" href="#managed-check">
              Check the figures <ArrowDown size={16} />
            </a>
          </div>
        </div>
        <img src="/art/inbox.webp" width="1200" height="1200" alt="" />
      </section>
      <section className="wrap section" id="managed-plans">
        <div className="label mono">12-month service</div>
        <h2>
          What needs looking after<em>?</em>
        </h2>
        <p className="pricing-intro">
          Each plan covers monitoring, fixes, small improvements and a report on what changed. We agree which
          jobs to look after and how to measure them. Here’s how that could work.
        </p>
        <div className="ms-plans">
          {plans.map(([name, count, hours, review, example]) => (
            <article key={name}>
              <div>
                <h3>
                  {name}
                  <em>.</em>
                </h3>
                <div className="ms-price">
                  {euro(rates[name])} <small>a month</small>
                </div>
                <p className="fine">{euro(rates[name] * 12)} over 12 months, ex VAT</p>
              </div>
              <div>
                <div className="ms-scope">
                  {count === 1 ? 'One live process' : 'Up to ' + count + ' live processes'}
                  {' · '}
                  {hours} hours a month
                  <br />
                  {review} review
                </div>
                <p>{example}</p>
              </div>
              <a className="button outline" href={book(name)}>
                Discuss {name} <ArrowUpRight size={16} />
              </a>
            </article>
          ))}
        </div>
        <div className="ms-terms">
          <p>
            <b>What the hours cover.</b> We work during Irish business hours. Meetings count towards the
            monthly allowance. Unused hours expire each month. We quote for extra work in writing before it
            starts.
          </p>
          <p>
            <b>What costs extra.</b> We bill monthly over a 12-month term. Prices exclude VAT, initial set-up,
            new builds, hosting, licences and AI usage. We set these out separately in the proposal.
          </p>
        </div>
        <div className="ms-links">
          <a className="textlink" href="/demo">
            Try a delivery example <ArrowRight size={16} />
          </a>
          <a className="textlink" href="/#pricing">
            See one-off projects <ArrowRight size={16} />
          </a>
        </div>
      </section>
      <ValueCheck />
      <section className="wrap section section-grid ms-call">
        <h2>
          What to bring to a call<em>.</em>
        </h2>
        <div>
          <p>
            Tell us how many jobs pass through the office, what slows them down and which tools you use. Leave
            out customer names and confidential records. The first 30 minutes are free.
          </p>
          <p>
            We’ll discuss where a person needs to approve the work, who can access your systems and what to
            test before committing to a year.
          </p>
          <a className="textlink" href="/contact">
            Ask a question first <ArrowRight size={16} />
          </a>
        </div>
      </section>
    </div>
  )
}
