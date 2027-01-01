export const desks = {
  delivery: {
    service: 'Task automation',
    message:
      'I tried the delivery docket demo. Could we check signed quantities against our orders before we invoice?',
    prompt: 'What if only part of the order arrives?',
    tip: 'Try removing the signature. Even a full load needs proof.',
    field: 'Packs received',
    min: 0,
    max: 12,
    start: 10,
    options: [
      ['signed', 'Signed docket', true],
      ['partial', 'Part billing agreed', true],
    ],
  },
  job: {
    service: 'Custom software',
    message: 'I tried the job sheet demo. Could we match payments taken at booking to the final bill?',
    prompt: 'Has the call-out been paid?',
    tip: 'Try a different job reference. The office needs to match the receipt before it can apply the money.',
    field: 'Hours on site',
    min: 1,
    max: 8,
    start: 2,
    options: [
      ['match', 'Receipt matches J–225', true],
      ['settled', 'Payment cleared', true],
    ],
  },
  order: {
    service: 'Task automation',
    message:
      'I tried the order email demo. Could we flag unclear quantities and repeat orders before picking?',
    prompt: 'What did Orla mean by “the usual”?',
    tip: 'Choose a size, then try the same order twice. See what the warehouse would receive.',
    field: 'Quantity requested',
    min: 1,
    max: 24,
    start: 6,
    options: [['repeat', 'Same order already logged', false]],
  },
}
export function enquiry(kind, path = '/contact') {
  return path + '?service=' + encodeURIComponent(desks[kind].service) + '&demo=' + kind
}
export function initialDesk(kind) {
  const d = desks[kind]
  return {
    n: d.start,
    size: 'unknown',
    ...Object.fromEntries(d.options.map(([key, , value]) => [key, value])),
  }
}
export const euro = (n) => '€' + n.toLocaleString('en-IE')
export function resolveDesk(kind, v) {
  const { n } = v
  const { min, max } = desks[kind]
  if (!Number.isInteger(n) || n < min || n > max) throw new RangeError('Outside sample range')
  if (kind === 'delivery') {
    const left = 12 - n
    const reason = !v.signed
      ? 'Dispatch needs a signed docket.'
      : !n
        ? 'No packs received. Check the delivery with dispatch.'
        : left && !v.partial
          ? 'Wait for the rest. The customer needs one invoice.'
          : ''
    const draft = reason ? 0 : n * 45
    return {
      rows: [
        ['Ordered', '12 × €45'],
        ['Received', n + ' of 12'],
        ['Unbilled', euro(540 - draft)],
      ],
      status: reason ? 'On hold' : 'Draft invoice',
      amount: euro(draft),
      caption: 'Ready for accounts',
      note:
        reason ||
        (left
          ? 'Bill only for the signed quantity. Keep ' +
            left +
            (left === 1 ? ' pack' : ' packs') +
            ' open on PO–4826.'
          : 'The docket matches the full order. Close the order once accounts approves.'),
    }
  }
  if (kind === 'job') {
    const total = 115 + n * 60
    const ok = v.match && v.settled
    return {
      rows: [
        ['Call-out + valve', '€80 + €35'],
        ['Labour', n + ' h × €60'],
        ['Visit total', euro(total)],
        ['Receipt', v.match ? 'J–225 · €80' : 'J–252 · €80'],
      ],
      status: ok ? 'Draft bill' : 'On hold',
      amount: ok ? euro(total - 80) : 'Pending',
      caption: 'Balance to review',
      note: !v.match
        ? 'The receipt belongs to J–252. Check both jobs before billing.'
        : !v.settled
          ? 'The €80 has yet to clear. Accounts should check before deducting it or asking for payment.'
          : 'Apply the cleared €80 once. Only labour and the valve are outstanding.',
    }
  }
  const box = euro(n * 18),
    cases = euro(n * 72)
  const unit =
    v.size === 'box' ? 'box' + (n === 1 ? '' : 'es') : v.size === 'case' ? 'case' + (n === 1 ? '' : 's') : ''
  const rows = [
    ['Boxes · ' + n + ' × €18', box],
    ['Cases · ' + n + ' × €72', cases],
    ['Difference', euro(n * 54)],
  ]
  if (v.repeat)
    return {
      rows,
      status: 'Possible duplicate',
      amount: 'On hold',
      caption: 'No new pick list',
      note: 'Sales should compare the two requests for Thursday with Orla before adding another order.',
    }
  if (!unit)
    return {
      rows,
      status: 'Draft reply',
      amount: 'On hold',
      caption: 'Waiting for a pack size',
      note:
        '“Hi Orla, for Thursday would you like ' +
        n +
        ' ' +
        (n === 1 ? 'box' : 'boxes') +
        ' of decaf (' +
        box +
        ') or ' +
        n +
        ' ' +
        (n === 1 ? 'case' : 'cases') +
        ' (' +
        cases +
        '), before VAT?”',
    }
  return {
    rows,
    status: 'Draft pick list',
    amount: v.size === 'box' ? box : cases,
    caption: 'Order to review',
    note:
      'Thursday · Canal Street Café, Dublin. Pick ' +
      n +
      ' ' +
      unit +
      ' of decaf once sales approves the order.',
  }
}
