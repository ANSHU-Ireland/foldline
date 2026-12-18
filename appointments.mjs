// Public holiday rules for the Republic of Ireland, as published by the WRC.
// https://www.workplacerelations.ie/en/what_you_should_know/public-holidays/
const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Dublin' })
const localHour = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Dublin',
  hour: '2-digit',
  hourCycle: 'h23',
})
const appointmentDate = new Intl.DateTimeFormat('en-IE', {
  timeZone: 'Europe/Dublin',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
export const appointmentLabel = (iso) => appointmentDate.format(new Date(iso))
export const today = (instant = new Date()) => localDate.format(instant)
export const addDays = (date, n) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10)

// Meeus / Jones / Butcher Gregorian computus.
function easterMonday(year) {
  const { floor } = Math
  const a = year % 19,
    b = floor(year / 100),
    c = year % 100
  const f = floor((b + 8) / 25),
    g = floor((b - f + 1) / 3)
  const h = (19 * a + b - floor(b / 4) - g + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * floor(c / 4) - h - (c % 4)) % 7
  const m = floor((a + 11 * h + 22 * l) / 451)
  const n = h + l - 7 * m + 114
  return new Date(Date.UTC(year, floor(n / 31) - 1, (n % 31) + 2)).toISOString().slice(0, 10)
}

export function holidays(year) {
  const day = (mmdd) => year + '-' + mmdd
  const monday = (start) => addDays(day(start), (8 - new Date(day(start)).getUTCDay()) % 7)
  const spring = new Date(day('02-01')).getUTCDay() === 5 ? day('02-01') : monday('02-01')
  return [
    day('01-01'),
    ...(year >= 2023 ? [spring] : []),
    day('03-17'),
    easterMonday(year),
    monday('05-01'),
    monday('06-01'),
    monday('08-01'),
    monday('10-25'),
    day('12-25'),
    day('12-26'),
  ]
}

export function availableSlots(start, blocked = new Set(), booked = new Set()) {
  const year = Number(start.slice(0, 4))
  const closed = new Set([...holidays(year), ...holidays(year + 1), ...blocked])
  const result = []
  for (let i = 1; i <= 21; i++) {
    const day = addDays(start, i)
    const noonUTC = new Date(day + 'T12:00:00Z')
    if ([0, 6].includes(noonUTC.getUTCDay()) || closed.has(day)) continue
    // UTC offset at noon accounts for Irish summer time on each bookable day.
    const offset = Number(localHour.format(noonUTC)) - 12
    for (let halfHour = 18; halfHour < 34; halfHour++) {
      if (halfHour === 26 || halfHour === 27) continue
      const slot = new Date(Date.parse(day) + (halfHour - 2 * offset) * 1800000).toISOString()
      if (!booked.has(slot)) result.push(slot)
    }
  }
  return result
}
