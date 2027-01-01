import test from 'node:test'
import assert from 'node:assert/strict'
import { desks, resolveDesk, initialDesk, enquiry } from '../src/deskRules.js'
test('Every delivery conserves the order value, including missing signatures and zero receipts', () => {
  for (let n = 0; n <= 12; n++)
    for (const signed of [true, false])
      for (const partial of [true, false]) {
        const r = resolveDesk('delivery', { n, signed, partial })
        const total = signed && (partial || n === 12) ? 45 * n : 0
        assert.equal(r.amount, '€' + total)
        assert.equal(r.rows[2][1], '€' + (540 - total))
        assert.equal(r.status, total ? 'Draft invoice' : 'On hold')
      }
})
test('Deduct one payment only with evidence of a match and clearance', () => {
  for (let n = 1; n <= 8; n++)
    for (const match of [true, false])
      for (const settled of [true, false]) {
        assert.equal(
          resolveDesk('job', { n, match, settled }).amount,
          match && settled ? '€' + (35 + n * 60) : 'Pending',
        )
      }
})
test('A repeat always overrides the pack choice, never guess a size', () => {
  for (let n = 1; n <= 24; n++)
    for (const size of ['box', 'case', 'unknown'])
      for (const repeat of [true, false]) {
        const r = resolveDesk('order', { n, size, repeat })
        assert.equal(
          r.status,
          repeat ? 'Possible duplicate' : size === 'unknown' ? 'Draft reply' : 'Draft pick list',
        )
        assert.equal(
          r.amount,
          repeat || size === 'unknown'
            ? 'On hold'
            : '€' + (n * (size === 'box' ? 18 : 72)).toLocaleString('en-IE'),
        )
      }
})
test('Reject out of range values and limit the enquiry to service and demo', () => {
  for (const [key, d] of Object.entries(desks)) {
    for (const n of [d.min - 1, d.max + 1, 1.5, NaN])
      assert.throws(() => resolveDesk(key, { ...initialDesk(key), n }), RangeError)
    assert.deepEqual(Object.fromEntries(new URL(enquiry(key), 'https://example.test').searchParams), {
      service: d.service,
      demo: key,
    })
  }
})
