import { test } from 'node:test'
import assert from 'node:assert/strict'
import { notifyTeam } from '../alerts.mjs'

const settings = {
  NODE_ENV: 'production',
  TEAM_ALERTS: 'true',
  ALERT_TO: 'team@example.com',
  ALERT_FROM: 'alerts@example.com',
  RESEND_API_KEY: 'fake-key',
  PUBLIC_ORIGIN: 'https://example.com/',
}

function fixture(t) {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('{}'))
  const warn = t.mock.method(console, 'warn', () => {})
  const env = { ...settings }
  t.mock.property(process, 'env', env)
  return { fetch, warn, env }
}

test('alerts require production, explicit opt-in and one configured team mailbox', async (t) => {
  const { fetch, env } = fixture(t)
  for (const change of [
    { NODE_ENV: 'development' },
    { NODE_ENV: 'test' },
    { npm_lifecycle_event: 'dev' },
    { TEAM_ALERTS: undefined },
    { TEAM_ALERTS: 'false' },
    { RESEND_API_KEY: '' },
    { ALERT_TO: 'someone@example.com,me@example.com' },
    { ALERT_FROM: 'invalid' },
    { PUBLIC_ORIGIN: 'http://localhost' },
    { PUBLIC_ORIGIN: 'https://example.com/client#token' },
    { PUBLIC_ORIGIN: 'https://user:password@example.com' },
    { PUBLIC_ORIGIN: undefined },
  ]) {
    Object.assign(env, change)
    assert.equal(await notifyTeam('enquiry', 7), false)
    for (const key of Object.keys(change)) env[key] = settings[key]
  }
  assert.equal(await notifyTeam('invalid', 2), false)
  assert.equal(await notifyTeam('message', 'client data'), false)
  assert.equal(fetch.mock.callCount(), 0)
})

test('only event type, enquiry number and the team login URL appear in alerts', async (t) => {
  const { fetch } = fixture(t)
  for (const [kind, title] of [
    ['enquiry', 'New enquiry'],
    ['booking', 'New booking'],
    ['message', 'New client message'],
    ['moved', 'Client rescheduled a call'],
    ['cancelled', 'Client cancelled a call'],
  ]) {
    assert.equal(await notifyTeam(kind, 25), true)
    const [url, options] = fetch.mock.calls.at(-1).arguments
    assert.equal(url, 'https://api.resend.com/emails')
    assert.equal(options.method, 'POST')
    assert.equal(options.headers.Authorization, 'Bearer fake-key')
    assert.ok(options.signal instanceof AbortSignal)
    assert.equal(options.redirect, 'error')
    assert.deepEqual(JSON.parse(options.body), {
      from: settings.ALERT_FROM,
      to: [settings.ALERT_TO],
      subject: 'Foldline | ' + title,
      text: 'Enquiry #25\nhttps://example.com/admin',
    })
  }
  assert.equal(fetch.mock.callCount(), 5)
})

test('provider failures resolve safely without disclosing credentials, recipients or response text', async (t) => {
  const { fetch, warn } = fixture(t)
  fetch.mock.mockImplementationOnce(async () => new Response('private response', { status: 429 }))
  assert.equal(await notifyTeam('booking', 1), false)
  fetch.mock.mockImplementationOnce(async () => {
    throw Error('fake-key team@example.com')
  })
  assert.equal(await notifyTeam('message', 2), false)
  assert.equal(warn.mock.callCount(), 2)
  assert.doesNotMatch(
    JSON.stringify(warn.mock.calls.map((c) => c.arguments)),
    /private|fake-key|example\.com/,
  )
})
