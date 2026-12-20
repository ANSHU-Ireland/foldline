export const rates = { Core: 4000, Scale: 8000, Partner: 14000 }
export const projects = {
  reviewPrice: 'Workflow review',
  automationPrice: 'Task automation',
  softwarePrice: 'Custom software',
}
export const topicFor = (a) => projects[a.project] || (a.plan ? 'Managed ' + a.plan : 'Managed service')
export const target = 3144000
export const mix = { Core: 18, Scale: 15, Partner: 5 }
export const months = [0, 4, 16, 32, 56, 86, 110, 140, 174, 212, 242, 262]
export const stages = [
  'Research',
  'Ready',
  'Booked',
  'Held',
  'Qualified',
  'Proposal',
  'Signed',
  'Lost',
  'Ended',
]
export const goals = { Research: 1500, Booked: 300, Held: 240, Qualified: 160, Proposal: 100, Live: 40 }
export const channels = ['Research', 'Advisor', 'Referral', 'Workshop', 'Inbound', 'Other']
export const permissions = ['Unverified', 'Requested call', 'Confirmed introduction', 'Explicit opt-in']
export const mrr = (a) => (a.plan ? Number(a.fee) : 0)
export const threshold = (a) => 24 * mrr(a) + Number(a.extras || 0)
export function phase(a, day) {
  if (a.stage === 'Signed') {
    if (a.project) return 'Won'
    if (a.end < day) return 'Ended'
    if (a.start <= day) return 'Live'
  }
  if (a.stage === 'Booked' && !a.slot) return 'Ready'
  return a.stage
}
export function summary(items, day) {
  const progress = Object.fromEntries(Object.keys(goals).map((k) => [k, 0]))
  const active = { Core: 0, Scale: 0, Partner: 0 }
  let projectWon = 0,
    projectProposed = 0,
    live = 0,
    proposed = 0,
    committed = 0,
    due = 0,
    renew = 0
  for (const a of items) {
    const state = phase(a, day)
    if (state === 'Won') projectWon += a.fee
    if (a.project && state === 'Proposal') projectProposed += a.fee
    for (const k of Object.keys(goals)) {
      if (a.project && ['Qualified', 'Proposal', 'Live'].includes(k)) continue
      if (
        k === 'Live'
          ? a.start && a.start <= day && ['Signed', 'Ended'].includes(a.stage) && a.history.Signed
          : a.history[k]
      )
        progress[k]++
    }
    if (state === 'Live') {
      live += mrr(a)
      active[a.plan]++
      if (Date.parse(a.end) - Date.parse(day) <= 90 * 86400000) renew++
    }
    if (state === 'Proposal') proposed += mrr(a)
    if (state === 'Signed') committed += mrr(a)
    if (a.due && a.due <= day && !a.blocked && !['Lost', 'Ended', 'Won'].includes(state)) due++
  }
  return {
    projectWon,
    projectProposed,
    live,
    arr: live * 12,
    proposed,
    committed,
    due,
    renew,
    active,
    progress,
  }
}
