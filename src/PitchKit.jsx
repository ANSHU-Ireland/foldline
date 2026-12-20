import React, { useState } from 'react'
import { ArrowUpRight, Copy, Download, Check } from 'lucide-react'
import './pitch-kit.css'

const eur = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const material = '/api/admin/rep/materials/'

function CopyLine({ label, text }) {
  const [state, set] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      set('Copied')
    } catch {
      set('Select the text below to copy it.')
    }
  }
  return (
    <div className="pk-copy">
      <button type="button" className="p-text" onClick={copy}>
        {state === 'Copied' ? <Check size={16} /> : <Copy size={16} />}
        {label}
      </button>
      <small role="status">{state}</small>
      {state && state !== 'Copied' && (
        <textarea
          aria-label={label + ' manually'}
          readOnly
          rows="4"
          onFocus={(e) => e.target.select()}
          value={text}
        />
      )}
    </div>
  )
}
export function Comparison({ card }) {
  if (!card) return null
  return (
    <div className="pk-compare">
      <strong>Ask the buyer</strong>
      <p>{card.question}</p>
      <details>
        <summary>Evidence and talking points</summary>
        <p>{card.evidence}</p>
        <p>{card.move}</p>
        <small>{card.caution}</small>
        <Sources card={card} />
      </details>
    </div>
  )
}
function Sources({ card }) {
  if (!card.sources.length) return null
  return (
    <div className="pk-links">
      {card.sources.map(([label, link]) => (
        <a key={link} className="p-text" href={link} rel="noreferrer" target="_blank">
          {label}
          <ArrowUpRight size={14} />
        </a>
      ))}
    </div>
  )
}
function File({ name, label }) {
  return (
    <a className="pk-file" download href={material + name}>
      <span>{label}</span>
      <small>
        {name.split('.').pop().toUpperCase()} <Download size={15} />
      </small>
    </a>
  )
}
export default function PitchKit({ data }) {
  const { rep, prices, battlecards, pitch } = data
  const [scenario, setScenario] = useState('delivery')
  const [provider, setProvider] = useState('')
  const [concern, setConcern] = useState(0)
  if (!pitch || !battlecards?.length) return <p>Refresh sales to load the latest pitch kit.</p>
  const example = pitch.scenarios.find((s) => s.id === scenario) || pitch.scenarios[0]
  const card = battlecards.find((c) => c.name === provider) || battlecards[0]
  const opening =
    'Hi, ' +
    (rep ? 'it’s ' + rep.name + '. I work independently with Foldline.' : 'I’m calling from Foldline.') +
    ' Is now still a good time?\n\n' +
    example.opening
  const reply = pitch.concerns[concern][1]
  return (
    <section className="pk-kit" aria-label="Sales pitch kit">
      <div className="pk-main">
        <section className="p-panel p-pad">
          <div className="pk-row">
            <h2>Pitch kit</h2>
            <select
              value={example.id}
              aria-label="Buyer scenario"
              onChange={(e) => setScenario(e.target.value)}
            >
              {pitch.scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <p>
            Use this opening only for an agreed call. Pause after each question and let the buyer decide
            whether to continue.
          </p>
          <blockquote aria-live="polite">{opening}</blockquote>
          <CopyLine key={opening} text={opening} label="Copy opening" />
          <div className="pk-example">
            <img alt="" src={'/art/' + example.art + '.webp'} width="132" height="132" />
            <div>
              <span className="p-label">Fictional example</span>
              <p>{example.result}</p>
              <a
                className="p-button plain"
                href={'/demo?example=' + example.id}
                target="_blank"
                rel="noreferrer"
              >
                {example.demo} <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
          <h3>After the demo</h3>
          <p>{example.next}</p>
          <small>
            Share only the public demo tab. Keep CRM records, pricing discussions and this guide off screen.
          </small>
        </section>
        <section className="p-panel p-pad">
          <div className="pk-row">
            <h2>Supplier comparison</h2>
            <select aria-label="Comparison" value={card.name} onChange={(e) => setProvider(e.target.value)}>
              {battlecards.map((c) => (
                <option key={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
          <p>{card.evidence}</p>
          <h3>Ask the buyer</h3>
          <p>{card.question}</p>
          <h3>How to respond</h3>
          <p>{card.move}</p>
          <div className="pk-warning">{card.caution}</div>
          <Sources card={card} />
          {card.sources.length > 0 && (
            <small>Reviewed {pitch.checked}. Recheck published claims and match scopes before quoting.</small>
          )}
        </section>
      </div>
      <aside className="pk-side">
        <section className="p-panel p-pad pk-downloads">
          <div className="p-label">Buyer presentation</div>
          <h2>From docket to invoice</h2>
          <p>Share the PDF on request. Check the current prices before sending it.</p>
          <File name="Foldline-Pitch.pdf" label="Buyer deck" />
          <File name="Foldline-Pitch.pptx" label="Slides with speaker notes" />
        </section>
        <section className="p-panel p-pad">
          <h3>Handling objections</h3>
          <select
            aria-label="Buyer concern"
            value={concern}
            onChange={(e) => setConcern(Number(e.target.value))}
          >
            {pitch.concerns.map(([q], i) => (
              <option value={i} key={q}>
                {q}
              </option>
            ))}
          </select>
          <p aria-live="polite">{reply}</p>
          <CopyLine key={reply} text={reply} label="Copy reply" />
        </section>
        <section className="p-panel p-pad">
          <h3>Project prices</h3>
          <dl>
            <div>
              <dt>Workflow review</dt>
              <dd>{eur.format(prices.reviewPrice)}</dd>
            </div>
            <div>
              <dt>Task automation</dt>
              <dd>From {eur.format(prices.automationPrice)}</dd>
            </div>
            <div>
              <dt>Custom software</dt>
              <dd>From {eur.format(prices.softwarePrice)}</dd>
            </div>
          </dl>
          <small>Ex VAT. The first 30 minutes are free. The owner approves scope, costs and staffing.</small>
          <div className="pk-links">
            <a className="p-text" target="_blank" rel="noreferrer" href="/demo#calculator">
              Estimate time <ArrowUpRight size={14} />
            </a>
            <a className="p-text" target="_blank" rel="noreferrer" href="/managed#managed-check">
              Check ongoing costs <ArrowUpRight size={14} />
            </a>
          </div>
        </section>
        <section className="p-panel p-pad">
          <div className="p-label">Internal only</div>
          <h3>Field notes</h3>
          <File name="Foldline-Field-Guide.pdf" label="Printable field guide" />
          <File name="FREELANCE-SALES.md" label="Sales playbook" />
          <File name="COMPETITIVE-RESEARCH.md" label="Competitor research" />
        </section>
      </aside>
    </section>
  )
}
