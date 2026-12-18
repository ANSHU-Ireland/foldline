import test from 'node:test'
import assert from 'node:assert/strict'
import { estimate } from '../src/estimate.js'

const work = { jobs: 60, minutes: 4, hourly: 30, weeks: 46, monthly: 60 }

test('a short working year still incurs twelve months of software fees', () => {
  const result = estimate(work, '1950')
  assert.equal(result.hours, 184)
  assert.equal(result.net, 4800)
  assert.equal(result.months, 4.875)
})

test('changing the quoted fee changes payback without changing hours or annual value', () => {
  const old = estimate(work, 1950)
  assert.deepEqual(estimate(work, '3900'), { ...old, months: old.months * 2 })
})

test('break-even or loss on running costs never promises a recovery date', () => {
  for (const monthly of [460, 461, 100000]) {
    const result = estimate({ ...work, monthly }, 1950)
    assert.equal(result.months, null)
    assert.ok(result.net <= 0)
  }
})

test('blank, non-finite, negative and out-of-step figures identify the fields to correct', () => {
  const result = estimate({ jobs: ' ', minutes: '2.25', hourly: -10, weeks: 53, monthly: 'Infinity' }, 1950)
  assert.deepEqual(result, { invalid: ['jobs', 'minutes', 'hourly', 'weeks', 'monthly'] })
})

test('half minutes and half euros work with the same string values as browser inputs', () => {
  const result = estimate(
    { jobs: '100', minutes: '1.5', hourly: '20.5', weeks: '40', monthly: '10.5' },
    '1950',
  )
  assert.equal(result.hours, 100)
  assert.equal(result.net, 1924)
})
