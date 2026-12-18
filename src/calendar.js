// RFC 5545 uses UTC basic format and CRLF line endings. Never embed contact
// details or a private client link in a file that may go to a shared calendar.
function timestamp(date) {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z')
}

export function saveAppointment(slot) {
  if (!slot || !Number.isFinite(Date.parse(slot))) return
  const start = new Date(slot)
  const stamp = timestamp(start)
  const calendar = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Foldline//Consultations//EN',
    'BEGIN:VEVENT',
    'UID:foldline-consultation-' + stamp,
    'DTSTAMP:' + timestamp(new Date()),
    'DTSTART:' + stamp,
    'DTEND:' + timestamp(new Date(start.getTime() + 30 * 60000)),
    'SUMMARY:Foldline 30-minute consultation',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([calendar], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'Foldline-consultation-' + stamp.slice(0, 8) + '.ics'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
