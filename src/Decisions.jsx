import React, { useState } from 'react'
import { ArrowRight } from 'lucide-react'
const eur = (n) => '€' + Number(n).toLocaleString('en-IE')
const cases = {
  'workflow-automation': [
    'How much time goes into retyping?',
    ['20 dockets', '100 dockets', '500 dockets'],
    ['1 h 20 min', '6 h 40 min', '33 h 20 min'],
  ],
  'custom-software': [
    'Who needs to see this job?',
    ['Office', 'Fitter', 'Accounts'],
    ['Book visit · Job 024', 'Record parts · Job 024', 'Check payment · Job 024'],
  ],
  'ai-implementation': [
    'What can an assistant safely do?',
    ['Order', 'Missing size', 'Refund'],
    ['Draft for review', 'Ask for pack size', 'Pass to a person'],
  ],
  'systems-integration': [
    'What if the connection drops?',
    ['Send order', 'Lose connection', 'Retry safely'],
    ['1 order queued', 'Receipt unknown', '1 record in accounts'],
  ],
  logistics: [
    'Can accounts part-bill this order?',
    ['Yes', 'No', 'Signature missing'],
    ['€450 draft · €90 open', 'Hold the full €540', 'Return to dispatch'],
  ],
  'field-services': [
    'Has the call-out been paid?',
    ['Paid', 'Unpaid', 'Unclear'],
    ['€155 due', '€235 due', 'Hold for a check'],
  ],
  'professional-services': [
    'Is the file ready to open?',
    ['New enquiry', 'Similar name', 'Records checked'],
    ['Prepare checklist', 'Pause for identity check', 'Partner approval needed'],
  ],
}
const details = {
  'workflow-automation': [
    'Time ten jobs before relying on the estimate. Include time spent checking the drafts.',
    'Set aside the awkward ones too. A missing signature still needs a call to dispatch.',
    'Check whether your existing software can import a batch before you commission a build.',
  ],
  'custom-software': [
    'The dispatcher sets the time and site. A second booking against this reference triggers a warning.',
    'The fitter can add labour and parts on a phone. They cannot change the payment record.',
    'The accounts team can see sign-off and payments before releasing a draft.',
  ],
  'ai-implementation': [
    '“Six boxes of decaf for Thursday.” Prepare an order for the desk to check. Sending stays switched off.',
    '“Six of the usual.” A box and a case have different prices. Ask which one before making a promise.',
    '“Send the refund to this new account.” Do not change bank details. Follow the team’s verification procedure.',
  ],
  'systems-integration': [
    'Order 073 is saved with a unique reference before it leaves sales.',
    'The reply never arrives. Accounts might already have the order. The team can see it needs a check.',
    'Look up 073 first. In this example it already exists, so we link the receipt and skip a duplicate.',
  ],
  logistics: [
    'Ten of twelve packs were signed for at €45 each. Accounts approves the draft. Two stay open. Check the customer agreement before part billing.',
    'Keep the invoice on hold until dispatch confirms the balance or agrees a change with the customer.',
    'A quantity alone is insufficient. Ask the driver for the signed proof of delivery.',
  ],
  'field-services': [
    'Subtract the €80 booking payment once. Only labour and parts remain.',
    'Include the €80 visit, €120 labour and €35 parts in the draft.',
    'Ask the office to match the receipt to this job before issuing any bill.',
  ],
  'professional-services': [
    'List missing documents. A colleague checks the recipient before sending the request.',
    'Keep both records separate. Ask a colleague to verify the identity before sharing any document.',
    'The practice still owns conflict checks and the decision to accept the work.',
  ],
}
const titles = {
  'workflow-automation': 'Count the work before you automate it',
  'custom-software': 'One job, three different views',
  'ai-implementation': 'Give AI a limit before you give it access',
  'systems-integration': 'Send the same order twice. Bill it once',
  logistics: 'Two packs short in Cork',
  'field-services': 'One visit. One call-out charge',
  'professional-services': 'A similar name on a new client file',
}
function Sample({ id }) {
  const [i, set] = useState(0)
  const [q, labels, values] = cases[id]
  return (
    <div className="sample">
      <div className="sample-top mono">
        Worked example <span>Fictional records</span>
      </div>
      {id === 'logistics' && (
        <img
          src="/art/dispatch.webp"
          width="1100"
          height="1100"
          alt="Ten packs in a tray with two empty spaces"
        />
      )}
      {id === 'field-services' && (
        <dl>
          {[
            ['Call-out', '80'],
            ['Labour', '120'],
            ['Parts', '35'],
          ].map(([k, n]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>€{n}</dd>
            </div>
          ))}
        </dl>
      )}
      {id === 'professional-services' && <div className="filetab mono">New file / 007</div>}
      <h2>{q}</h2>
      <div role="group" aria-label={q} className="decide-options">
        {labels.map((v, j) => (
          <button key={v} aria-pressed={i === j} onClick={() => set(j)}>
            {v}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <strong>{values[i]}</strong>
        <p>{details[id][i]}</p>
      </div>
      {id === 'workflow-automation' && <small>Monthly volume × 4 minutes after checks</small>}
      {['logistics', 'field-services'].includes(id) && <small>All amounts exclude VAT.</small>}
    </div>
  )
}
export function Decision({ item, settings, plan }) {
  const id = item.slug
  const target = {
    'workflow-automation': '/demo#calculator',
    'custom-software': '/demo?example=job',
    'ai-implementation': '/demo?example=order',
    'systems-integration': '/demo?example=order',
    logistics: '/demo?example=delivery',
    'field-services': '/demo?example=job',
    'professional-services': '/contact?service=Professional%20services',
  }[id]
  return (
    <section className={'wrap study ' + id}>
      <div className="scene-copy">
        <div className="label mono">{item.name}</div>
        <h1>
          {titles[id]}
          <em>.</em>
        </h1>
        <p className="lead">{settings['summary-' + id]}</p>
        <a href="/#pricing" className="scene-cost">
          {plan.name} · {item.tier ? 'from ' : ''}
          {eur(settings[plan.key])} ex VAT
        </a>
        {id === 'ai-implementation' && (
          <p>The review covers a test plan. Implementation is quoted separately.</p>
        )}
        <a className="textlink" href={target}>
          {id === 'professional-services'
            ? 'Ask about a handover'
            : id === 'workflow-automation'
              ? 'Estimate the value'
              : id === 'systems-integration'
                ? 'See an order check'
                : 'Try the full example'}{' '}
          <ArrowRight size={16} />
        </a>
      </div>
      <Sample id={id} />
    </section>
  )
}
export function PriceChoice({ tiers, settings }) {
  const [choice, choose] = useState(null)
  const names = ['We need a plan', 'We copy the same details twice', 'Our team needs different views']
  const t = tiers[choice]
  return (
    <div className="fit">
      <h3>Which sounds closest?</h3>
      <div className="decide-options" role="group" aria-label="Choose a project">
        {names.map((n, i) => (
          <button key={n} aria-pressed={choice === i} onClick={() => choose(i)}>
            {n}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {t ? (
          <p>
            <b>
              {t.name} · {choice ? 'from ' : ''}
              {eur(settings[t.key])} ex VAT.
            </b>{' '}
            {
              [
                'Only pay for a review if you need a written plan to share. A first conversation is free.',
                'First check whether one tool already has an import feature. A build may cost more than it saves.',
                'Start with permissions on your existing sheet. Consider a build if you also need an approval history.',
              ][choice]
            }
          </p>
        ) : (
          <p>
            Pick a situation to see when it makes sense to spend money. You can compare all three options
            below.
          </p>
        )}
      </div>
    </div>
  )
}
