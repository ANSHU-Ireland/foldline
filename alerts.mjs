// Only static event text and database IDs cross this boundary. The team
// mailbox and sender must be configured by the operator on the server.
const titles = new Map([
  ['enquiry', 'New enquiry'],
  ['booking', 'New booking'],
  ['message', 'New client message'],
  ['moved', 'Client rescheduled a call'],
  ['cancelled', 'Client cancelled a call'],
])
const mailbox = (value) =>
  typeof value === 'string' &&
  value.length <= 254 &&
  /^[a-z0-9._+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value)

export async function notifyTeam(kind, id) {
  const env = process.env
  if (env.NODE_ENV !== 'production' || env.TEAM_ALERTS !== 'true' || env.npm_lifecycle_event === 'dev')
    return false
  if (!titles.has(kind) || !Number.isSafeInteger(id) || id < 1) return false

  const { ALERT_FROM, ALERT_TO, RESEND_API_KEY, PUBLIC_ORIGIN } = env
  try {
    const site = URL.parse(PUBLIC_ORIGIN)
    if (
      !site ||
      site.protocol !== 'https:' ||
      site.username ||
      site.password ||
      site.search ||
      site.hash ||
      site.pathname !== '/' ||
      !mailbox(ALERT_FROM) ||
      !mailbox(ALERT_TO) ||
      !RESEND_API_KEY?.trim()
    ) {
      console.warn('Team alert skipped. Check email alert settings.')
      return false
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: ALERT_FROM,
        to: [ALERT_TO],
        subject: 'Foldline | ' + titles.get(kind),
        text: 'Enquiry #' + id + '\n' + site.origin + '/admin',
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
    })
    await response.body?.cancel()
    if (response.ok) return true
  } catch {
    // Network failures and provider response bodies can contain secrets.
  }
  console.warn('Team alert failed. Check the provider and review the admin inbox.')
  return false
}
