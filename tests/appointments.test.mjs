import test from 'node:test'
import assert from 'node:assert/strict'
import { holidays, availableSlots, today, addDays } from '../appointments.mjs'

const tables = {
  2026: '01-01 02-02 03-17 04-06 05-04 06-01 08-03 10-26 12-25 12-26',
  2027: '01-01 02-01 03-17 03-29 05-03 06-07 08-02 10-25 12-25 12-26',
}
for (const [year, days] of Object.entries(tables)) {
  test('Irish public holidays match WRC calendar for ' + year, () => {
    const expected = days.split(' ').map((day) => year + '-' + day)
    assert.deepEqual(holidays(Number(year)), expected)
    for (const date of expected) {
      const starts = availableSlots(addDays(date, -3))
      assert.ok(starts.length > 0)
      assert.ok(starts.every((s) => !s.startsWith(date)))
    }
  })
}

test('St Brigid’s Day is on Friday if 1 February falls on Friday', () => {
  assert.ok(holidays(2030).includes('2030-02-01'))
  assert.ok(!holidays(2030).includes('2030-02-04'))
})

test('inter-year booking window excludes Christmas and New Year while allowing later weekdays', () => {
  const starts = availableSlots('2026-12-17')
  assert.equal(starts[0], '2026-12-18T09:00:00.000Z')
  assert.equal(starts.at(-1), '2027-01-07T16:30:00.000Z')
  assert.ok(starts.every((s) => !/^2026-12-25|^2027-01-01/.test(s)))
  assert.equal(starts.length, 13 * 14)
})

test('Dublin date rolls over before UTC in summer and at UTC midnight in winter', () => {
  assert.equal(today(new Date('2026-07-12T23:15Z')), '2026-07-13')
  assert.equal(today(new Date('2026-02-12T23:15Z')), '2026-02-12')
})

for (const [before, first, after, offset] of [
  ['2026-03-27', '09', '2026-03-30', '08'],
  ['2026-10-23', '08', '2026-10-27', '09'],
]) {
  test('Dublin business hours stay constant across clock change after ' + before, () => {
    const starts = availableSlots(addDays(before, -1))
    for (const [date, hour] of [
      [before, first],
      [after, offset],
    ]) {
      const onDay = starts.filter((s) => s.startsWith(date))
      assert.equal(onDay.length, 14)
      assert.equal(onDay[0], date + 'T' + hour + ':00:00.000Z')
      const toMins = (t) => Date.parse(t) / 60000 - Date.parse(onDay[0]) / 60000
      assert.deepEqual(onDay.map(toMins), [0, 30, 60, 90, 120, 150, 180, 210, 300, 330, 360, 390, 420, 450])
    }
  })
}

test('no availability if every bookable day is blocked', () => {
  const start = '2027-01-02'
  const blocked = new Set(availableSlots(start).map((slot) => slot.slice(0, 10)))
  assert.deepEqual(availableSlots(start, blocked), [])
})

test('an occupied appointment removes only that half hour, preserving adjacent slots', () => {
  const start = '2027-02-24'
  const all = availableSlots(start)
  const removed = all[5]
  assert.deepEqual(
    availableSlots(start, new Set(), new Set([removed])),
    all.filter((s) => s !== removed),
  )
})
