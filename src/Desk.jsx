import React, { useState } from 'react'
import { ArrowRight, Download, RotateCcw, Minus, Plus } from 'lucide-react'
import { desks, enquiry, initialDesk, resolveDesk } from './deskRules.js'
import './desk.css'

export default function Desk({ kind, item }) {
  const d = desks[kind]
  const [v, set] = useState(() => initialDesk(kind))
  const change = (part) => set({ ...v, ...part })
  const r = resolveDesk(kind, v)
  const fields = [
    [d.field, v.n],
    ...(kind === 'order' ? [['Confirmed size', v.size]] : []),
    ...d.options.map(([k, label]) => [label, v[k] ? 'Yes' : 'No']),
  ]
  const brief = [
    'FOLDLINE    /    FICTIONAL SAMPLE    /    Ex VAT',
    item.customer + '   ' + item.ref,
    d.prompt,
    '',
    ...[...fields, ...r.rows].map(([label, val]) => label + '   ' + val),
    '',
    r.status + '   ' + r.caption + '   ' + r.amount,
    r.note,
    '',
    'For discussion',
    'Who checks this today?',
    'Where is the proof kept?',
    'What should always need approval?',
    '',
    'Nothing sent or posted. Try the original example at ' + '/demo?example=' + kind + '&mode=desk',
  ].join('\n')
  function save() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([brief.replace('/demo?', location.origin + '/demo?')], { type: 'text/plain;charset=utf-8' }),
    )
    a.download = 'Foldline-' + kind + '-sample.txt'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <div className="desk">
      <div className="ds-input">
        <a className="ds-summary" href="#draft">
          {r.status} · {r.amount} ↓
        </a>
        <div className="ds-kicker mono">
          {item.city} / {item.ref}{' '}
          <button onClick={() => set(initialDesk(kind))}>
            <RotateCcw size={14} /> Reset
          </button>
        </div>
        <h2>{d.prompt}</h2>
        <p>{d.tip}</p>
        <div className="ds-step">
          <label htmlFor="qty">{d.field}</label>
          <button
            aria-label="Decrease quantity"
            disabled={v.n === d.min}
            onClick={() => change({ n: v.n - 1 })}
          >
            <Minus size={17} />
          </button>
          <output htmlFor="qty">{v.n}</output>
          <button
            aria-label="Increase quantity"
            disabled={v.n === d.max}
            onClick={() => change({ n: v.n + 1 })}
          >
            <Plus size={17} />
          </button>
        </div>
        <input
          id="qty"
          type="range"
          min={d.min}
          max={d.max}
          value={v.n}
          onChange={(e) => change({ n: Number(e.target.value) })}
        />
        {kind === 'order' && (
          <div className="ds-units" role="group" aria-label="Pack size confirmed by Orla">
            {[
              ['unknown', 'Unclear'],
              ['box', 'Boxes'],
              ['case', 'Cases'],
            ].map(([key, label]) => (
              <button key={key} aria-pressed={key === v.size} onClick={() => change({ size: key })}>
                {label}
              </button>
            ))}
          </div>
        )}
        {d.options.map(([key, label]) => (
          <label key={key} className="ds-check">
            <input type="checkbox" checked={v[key]} onChange={() => change({ [key]: !v[key] })} />
            {label}
          </label>
        ))}
      </div>
      <div className="ds-board" id="draft" tabIndex={-1}>
        <div className="ds-sheet" aria-live="polite" aria-atomic="true">
          <div className="ds-kicker mono">
            {item.customer}
            <span>{r.status}</span>
          </div>
          <div className="ds-total">{r.amount}</div>
          <div>{r.caption} · ex VAT</div>
          {kind === 'delivery' && (
            <div className="ds-packs" aria-hidden="true">
              {Array.from({ length: 12 }, (_, i) => (
                <i key={i} className={i < v.n ? 'received' : ''} />
              ))}
            </div>
          )}
          <dl>
            {r.rows.map(([k, val]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{val}</dd>
              </div>
            ))}
          </dl>
          <p>{r.note}</p>
        </div>
        <button className="textlink" onClick={save}>
          <Download size={16} /> Save sample for my team (.txt)
        </button>
      </div>
      <div className="ds-next">
        <div>
          <strong>How would this work in your business?</strong>
          <p>
            Bring one routine job to a free call. We’ll map who checks it and what could run automatically.
            Only the topic carries over.
          </p>
        </div>
        <div>
          <a className="button orange" href={enquiry(kind, '/book')}>
            Book a free call <ArrowRight size={17} />
          </a>
          <a className="textlink" href={enquiry(kind)}>
            Ask by message <ArrowRight size={16} />
          </a>
        </div>
      </div>
    </div>
  )
}
