import Desk from './Desk.jsx'
import { desks, enquiry } from './deskRules.js'
import React, { useState, useRef } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDown,
  Check,
  FileCheck2,
  TriangleAlert,
  RotateCcw,
  Printer,
  Play,
} from 'lucide-react'
import { estimate, limits } from './estimate'

const examples = {
  delivery: {
    label: 'Delivery docket',
    ref: 'CK–1042',
    city: 'Cork',
    author: 'Stores',
    doc: 'Proof of delivery',
    title: 'What should go on the invoice?',
    customer: 'Harbour Building Supplies',
    note: 'Ten packs left with the site manager. The last two will follow on Monday.',
    lines: [
      ['Order', 'PO–4826'],
      ['Item', 'Insulation packs'],
      ['Ordered', '12 × €45'],
      ['Delivered', '10 packs'],
    ],
    start:
      'The order is worth €540. Accounts has the signed docket. Before you bill the full amount, check what arrived.',
    action: 'Check the delivery',
    risk: 'Two packs short',
    desc: 'The order says 12, but only 10 were signed for. Billing the whole order would add €90 too soon. The customer allows part deliveries. What would you like to do?',
    ok: 'Draft for 10 packs',
    hold: 'Wait for the other two',
    result: 'Draft invoice',
    output: [
      ['Order', 'PO–4826'],
      ['Delivered', '10 × €45'],
      ['Subtotal ex VAT', '€450'],
      ['Still to deliver', '2 packs · €90'],
    ],
    complete: 'Accounts can check the draft for €450. The remaining €90 stays open for Monday’s delivery.',
    held: 'Accounts holds the full €540 until dispatch confirms that the last two packs have arrived.',
  },
  job: {
    label: 'Job sheet',
    ref: 'GY–0225',
    city: 'Galway',
    author: 'Service van 3',
    doc: 'Service report',
    title: 'Was that call-out billed twice?',
    customer: 'Claddagh Court',
    note: 'Pump back in service. The office took the call-out fee when the visit was booked.',
    lines: [
      ['Job', 'J–225'],
      ['Call-out', '€80'],
      ['Labour', '2 hours × €60'],
      ['Parts', '1 valve · €35'],
    ],
    start:
      'A fitter sends the day’s job sheet to the office. The total is €235 before VAT. Check it against the booking.',
    action: 'Match the payment',
    risk: 'Call-out already paid',
    desc: 'A payment of €80 is recorded against J–225. Charging for the visit again would mean a call from the customer.',
    ok: 'Apply the €80 payment',
    hold: 'Ask accounts to check',
    result: 'Draft bill',
    output: [
      ['Job', 'J–225'],
      ['Labour and parts', '€155'],
      ['Call-out', '€80 paid'],
      ['Balance ex VAT', '€155'],
    ],
    complete:
      'Accounts can review the job and the payment together. The call-out appears once and the bill shows €155 outstanding before VAT.',
    held: 'The office receives the job number and the payment reference together. The bill stays on hold while they check.',
  },
  order: {
    label: 'Order email',
    ref: 'DL–0239',
    city: 'Dublin',
    author: 'Sales desk',
    doc: 'Customer email',
    title: 'Is that six boxes or six cases?',
    customer: 'Canal Street Café',
    note: 'Could you send six of the usual decaf to our Dublin shop on Thursday? Thanks, Orla.',
    lines: [
      ['From', 'Canal Street Café'],
      ['Subject', 'Thursday delivery'],
      ['Product', 'Decaf coffee'],
      ['Quantity', '6'],
    ],
    start:
      'A regular customer sends a short order. Your price list has two sizes. See why a quick question is cheaper than a return trip.',
    action: 'Check the order',
    risk: 'The pack size is missing',
    desc: 'A box costs €18 and a case costs €72. The same email could mean a €108 order or a €432 order. There isn’t enough information to choose.',
    ok: 'Draft a question',
    hold: 'Set aside for a call',
    result: 'Draft reply',
    output: [
      ['To', 'Orla'],
      ['Subject', 'Thursday delivery'],
    ],
    body: 'Hi Orla, for Thursday would you like six boxes of decaf (€108) or six cases (€432), before VAT? We’ll confirm the order once we hear back. Thanks.',
    complete:
      'Sales can read the reply before sending. The order stays open until Orla confirms the pack size.',
    held: 'The sales desk gets a reminder to ring Orla before Thursday. Nothing goes on the picking list.',
  },
}

function Paper({ item, result = false }) {
  return (
    <div className="specimen">
      <div className="slip">
        <div className="slip-top mono">
          <span>{item.city} / IE</span>
          <span>{item.ref}</span>
        </div>
        <div className="slip-title">{result ? item.result : item.doc}</div>
        <div className="slip-customer">{item.customer}</div>
        <dl>
          {(result ? item.output : item.lines).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {(!result || item.body) && <p>{result ? item.body : item.note}</p>}
        <div className="slip-bottom">
          <i aria-hidden="true" />
          <strong className="mono">{result ? 'For approval' : 'Sample'}</strong>
        </div>
      </div>
    </div>
  )
}
export function DemoIntro() {
  return (
    <section className="section wrap teaser">
      <div>
        <div className="label mono">Interactive demo</div>
        <h2>
          12 ordered. 10 delivered.
          <br />
          What would you bill<em>?</em>
        </h2>
        <p className="lead">
          Spot the €90 difference before an invoice goes out. Try a sample delivery, a job sheet or an email
          order.
        </p>
        <a href="/demo" className="button black">
          Try the demo <Play size={16} fill="currentColor" />
        </a>
        <p>
          <a className="textlink" href="/demo?example=delivery&mode=desk">
            Change the figures yourself <ArrowRight size={16} />
          </a>
        </p>
        <p className="fine">No sign-up. No customer data needed.</p>
      </div>
      <div className="teaser-art">
        <Paper item={examples.delivery} />
      </div>
    </section>
  )
}

const currency = (n) =>
  new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(n)
const number = (n) => n.toLocaleString('en-IE', { maximumFractionDigits: 1 })
const initial = { jobs: 60, minutes: 4, hourly: 30, weeks: 46, monthly: 60 }
export function Calculator({ fee, kind, desk }) {
  const service = desks[kind].service
  const to = (path) => (desk ? enquiry(kind, path) : path + '?service=' + encodeURIComponent(service))

  const [values, set] = useState(initial)
  const { hours, net, months, invalid } = estimate(values, fee)
  return (
    <section className="wrap section calc" id="calculator">
      <div className="label mono">Estimate your time</div>
      <h2>
        Would it pay for itself<em>?</em>
      </h2>
      <p className="calc-intro">
        Try your own figures. Count only minutes you could save after checking the work. These sample figures
        are for illustration. Your entries stay on this page.
      </p>
      <div className="calc-grid">
        <div className="calc-inputs">
          {limits.map(([key, label, min, max, step]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                step={step}
                min={min}
                max={max}
                value={values[key]}
                aria-invalid={invalid?.includes(key) || false}
                onChange={(e) => set({ ...values, [key]: e.target.value })}
              />
              {invalid?.includes(key) && (
                <small>
                  Enter {min} to {max} in steps of {step}.
                </small>
              )}
            </label>
          ))}
          <button className="textlink" onClick={() => set(initial)}>
            <RotateCcw size={15} />
            Reset figures
          </button>
        </div>
        <div className="estimate">
          <div className="mono">
            {service} · from {currency(fee)} set-up ex VAT
          </div>
          <div className="estimate-data" aria-live="polite" aria-atomic="true">
            {invalid ? (
              <p>Please check the highlighted figures.</p>
            ) : (
              <>
                <strong>{number(hours)} hours</strong>
                <p>of staff time a year</p>
                <dl>
                  <div>
                    <dt>Annual value of that time</dt>
                    <dd>{currency(hours * values.hourly)}</dd>
                  </div>
                  <div>
                    <dt>Yearly software costs</dt>
                    <dd>{currency(values.monthly * 12)}</dd>
                  </div>
                  <div>
                    <dt>Value after running costs</dt>
                    <dd>{currency(net)}</dd>
                  </div>
                  <div>
                    <dt>First year after set-up</dt>
                    <dd>{currency(net - Number(fee))}</dd>
                  </div>
                  <div>
                    <dt>Estimated payback</dt>
                    <dd>
                      {months === null
                        ? 'No payback'
                        : months < 0.1
                          ? 'Under 0.1 months'
                          : number(months) + ' months'}
                    </dd>
                  </div>
                </dl>
                <p className="fine">
                  {!months
                    ? 'The running cost would use up the value of the time saved. Check what your existing tools can do first.'
                    : net < Number(fee)
                      ? 'The first year falls short of the starting fee. Check simpler options first and allow for staff training.'
                      : 'Time saved only pays for the work if you can put those hours to use or reduce costs. This is an estimate, not a cash saving.'}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
      <details>
        <summary>How we work it out</summary>
        <p>
          Jobs per week × minutes saved × working weeks ÷ 60 gives annual hours saved. We multiply by the cost
          per hour and subtract 12 months of software fees. We divide the starting price for{' '}
          {service.toLowerCase()}
          by the remaining monthly value to estimate payback. It excludes VAT, any separate review, extra work
          and financing costs.
        </p>
      </details>
      <div className="actions">
        <a className="button black" href={to('/book')}>
          Book a free call <ArrowUpRight size={17} />
        </a>
        <a className="textlink" href={to('/contact')}>
          Ask about your figures <ArrowRight size={16} />
        </a>
        <button className="textlink printdemo" onClick={() => window.print()}>
          <Printer size={16} /> Print estimate
        </button>
      </div>
    </section>
  )
}

export function Demo({ settings, search }) {
  const query = new URLSearchParams(search).get('example')
  const [kind, pick] = useState(Object.hasOwn(examples, query) ? query : 'delivery')
  const [desk, showDesk] = useState(new URLSearchParams(search).get('mode') === 'desk')
  function switchMode(on) {
    const url = new URL(location.href)
    if (on) url.searchParams.set('mode', 'desk')
    else url.searchParams.delete('mode')
    history.replaceState(null, '', url)
    showDesk(on)
  }
  const [stage, set] = useState('source')
  const item = examples[kind]
  const worked = stage === 'draft',
    start = stage === 'source',
    check = stage === 'check'
  const focus = useRef(null)
  const advance = (next) => {
    set(next)
    requestAnimationFrame(() => {
      focus.current?.focus({ preventScroll: true })
      if (window.innerWidth <= 800) focus.current?.scrollIntoView({ block: 'start' })
    })
  }
  return (
    <>
      <section className="wrap lab">
        <div className="label mono">Interactive demo</div>
        <div className="lab-heading">
          <h1>
            Try a day in the office<em>.</em>
          </h1>
          <a className="textlink" href="#calculator">
            Estimate your savings <ArrowDown size={16} />
          </a>
        </div>
        <p>
          Pick a fictional job.{' '}
          {desk
            ? 'Change the figures to see the result straight away.'
            : 'Follow the steps or try your own figures.'}{' '}
          Nothing is sent.
        </p>
        <div className="ds-mode" role="group" aria-label="Demo mode">
          <button aria-pressed={!desk} onClick={() => switchMode(false)}>
            Guided example
          </button>
          <button aria-pressed={desk} onClick={() => switchMode(true)}>
            Try your own figures
          </button>
        </div>
        <div className="lab-tabs" role="group" aria-label="Sample job">
          {Object.entries(examples).map(([id, e]) => (
            <button
              key={id}
              aria-pressed={kind === id}
              onClick={() => {
                const nextURL = new URL(window.location.href)
                nextURL.searchParams.set('example', id)
                history.replaceState(null, '', nextURL)
                pick(id)
                set('source')
              }}
            >
              {e.label}
            </button>
          ))}
        </div>
        {desk ? (
          <Desk key={kind} kind={kind} item={item} />
        ) : (
          <>
            <div className="workbench" data-stage={stage} key={kind}>
              <div className="lab-paper" key={worked ? 'draft' : 'source'}>
                <Paper item={item} result={worked} />
              </div>
              <div className="decision" ref={focus} tabIndex={-1} aria-live="polite">
                <div className="mono">
                  <i />
                  Step {start ? '1' : check ? '2' : '3'} of 3
                </div>
                {check ? <TriangleAlert size={27} /> : !start ? <FileCheck2 size={27} /> : null}
                <h2>
                  {start
                    ? item.title
                    : check
                      ? item.risk
                      : worked
                        ? 'Ready for review.'
                        : 'On hold for a check.'}
                </h2>
                <p>{start ? item.start : check ? item.desc : worked ? item.complete : item.held}</p>
                {worked && item.body && <p className="mobile-reply">{item.body}</p>}
                <div className="lab-choices">
                  {start ? (
                    <button className="button orange" onClick={() => advance('check')}>
                      {item.action} <ArrowRight size={17} />
                    </button>
                  ) : check ? (
                    <>
                      <button className="button orange" onClick={() => advance('draft')}>
                        {item.ok}
                        <Check size={18} />
                      </button>
                      <button className="textlink" onClick={() => advance('hold')}>
                        {item.hold}
                      </button>
                    </>
                  ) : (
                    <>
                      <a className="button black" href="#calculator">
                        Estimate savings <ArrowDown size={17} />
                      </a>
                      <a className="textlink" href={'/demo?example=' + kind + '&mode=desk'}>
                        Change the figures <ArrowRight size={16} />
                      </a>
                      <button className="textlink" onClick={() => advance('check')}>
                        Change my decision
                      </button>
                    </>
                  )}
                </div>
                {!start && (
                  <button className="lab-reset" onClick={() => advance('source')}>
                    <RotateCcw size={15} />
                    Start again
                  </button>
                )}
              </div>
            </div>
            {!start && !check && (
              <div className="bridge">
                <strong>
                  {worked ? 'Who would approve this in your office?' : 'Who should resolve a hold?'}
                </strong>
                <a className="textlink" href={enquiry(kind)}>
                  Ask about this job <ArrowRight size={16} />
                </a>
              </div>
            )}
          </>
        )}
        <p className="lab-note">
          In a real set-up, AI can help read an email or a photo of a docket. Simple rules check the figures.
          Your team decides what goes out.
        </p>
      </section>
      <Calculator
        kind={kind}
        desk={desk}
        fee={kind === 'job' ? settings.softwarePrice : settings.automationPrice}
      />
    </>
  )
}
