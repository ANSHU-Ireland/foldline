// Weeks are working weeks. Licences are paid even in months with no work.
export const limits = [
  ['jobs', 'Jobs a week', 1, 10000, 1],
  ['minutes', 'Minutes saved per job', 0, 480, 0.5],
  ['hourly', 'Cost of an hour (€)', 0, 1000, 0.5],
  ['weeks', 'Working weeks a year', 1, 52, 1],
  ['monthly', 'Monthly software cost (€)', 0, 100000, 0.5],
]
export function estimate(values, fee) {
  const invalid = limits
    .filter(([k, , min, max, step]) => {
      const value = Number(values[k])
      return (
        String(values[k]).trim() === '' ||
        !Number.isFinite(value) ||
        value < min ||
        value > max ||
        value % step !== 0
      )
    })
    .map(([k]) => k)
  if (invalid.length) return { invalid }
  const { jobs, minutes, hourly, weeks, monthly } = values
  const hours = (jobs * minutes * weeks) / 60
  const net = hours * hourly - monthly * 12
  return { hours, net, months: net > 0 ? (Number(fee) * 12) / net : null }
}
