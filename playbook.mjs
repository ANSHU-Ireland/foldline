// The server supplies these scripts only to authenticated sales users.
// Public offers and sources checked 20 December 2026. See COMPETITIVE-RESEARCH.md.
export const battlecards = [
  {
    name: 'Accenture',
    evidence:
      'Accenture describes enterprise AI, transport planning and managed supply chain operations. Its Irish research highlights integration, skills and trust as barriers.',
    question:
      'Does your current programme already cover this problem? If it does, when can your team test it?',
    move: 'If it falls outside the agreed scope, could we show one sample job to the programme owner and compare routes? If the work is already funded and scheduled, I’d leave it with that team.',
    caution:
      'Respect procurement rules. Scale alone tells you nothing about price, responsiveness or willingness to take a smaller job.',
    sources: [
      ['Supply chain services', 'https://www.accenture.com/en/services/supply-chain'],
      ['AI services', 'https://www.accenture.com/en/services/ai-data'],
      ['Irish study', 'https://www.accenture.com/en-ie/insights/ai-data/generating-impact'],
    ],
  },
  {
    name: 'Consulting.ie',
    evidence:
      'Consulting.ie offers a free roadmap, fixed build prices and client ownership. It describes a central database and ongoing support for logistics teams.',
    question:
      'Could both teams show the same short delivery on sample records first? Which fields would need to move for a live test?',
    move: 'Let’s ask both teams for the same two-tool brief, a written build price, the optional monthly work and the handover. If your brief is clear, we can skip our paid review.',
    caution:
      'Their software ownership and monthly service options can coexist. Never suggest a hidden charge or treat sample job amounts as their fees.',
    sources: [
      ['FAQ', 'https://www.consulting.ie/faq'],
      ['Logistics', 'https://www.consulting.ie/logistics'],
      ['Process', 'https://www.consulting.ie/how-we-work'],
      ['Roadmap', 'https://www.consulting.ie/roadmap'],
    ],
  },
  {
    name: 'Waterford AI',
    evidence:
      'Its Dublin page lists business automation from €1,200. A starting figure alone does not establish a like-for-like project cost.',
    question: 'Do both prices include the same two tools, the approval step and the handover?',
    move: 'I can ask our owner to price exactly that scope. If the lower offer covers the same checks, running costs and support you need, take it.',
    caution: 'Confirm VAT, scope and current prices with each supplier before comparing.',
    sources: [['Dublin services', 'https://waterford-ai.ie/dublin']],
  },
  {
    name: 'Tús AI',
    evidence:
      'Its published ranges include €2,500–€6,000 for one focused workflow and €750–€3,000 a month for AI operations support.',
    question:
      'Which support hours, incident responsibilities and improvements are included over the first year?',
    move: 'Let’s separate the one-off build from the cost of looking after it. Could your own team handle the checks after training?',
    caution: 'Compare response commitments and effort. A recurring service needs its own business case.',
    sources: [['Pricing', 'https://www.tusai.ie/pricing/']],
  },
  {
    name: 'In-house',
    evidence:
      'Ask the person who owns the current software what the business already pays for and which settings they can change.',
    question:
      'Could a rule in your existing software catch that mistake? Who could try it using ten sample jobs?',
    move: 'If your team can solve it with a setting, I’d start there. If a gap remains, we can look at that one handover together.',
    caution: 'Use the buyer’s own evidence. Compare staff time, oversight and maintenance on both routes.',
    sources: [],
  },
  {
    name: 'Wisdom Engineers',
    evidence:
      'Its published examples include a €495 half-day assessment, automation and AI agents from €2,500 and concierge support from €450 per month, ex VAT.',
    question:
      'What would you like to be able to do after the assessment, and what should each supplier put in writing?',
    move: 'If you already know which task to change, would it help to go straight to a scoped quote? If the steps are unclear, a process map could help both teams price the same work.',
    caution:
      'Assessment prices do not establish which deliverable fits. Confirm duration, ownership and technical checks.',
    sources: [['Published fees', 'https://wisdomengineers.ie/pricing/']],
  },
]
export const pitchGuide = {
  checked: '20 December 2026',
  scenarios: [
    {
      id: 'delivery',
      label: 'Distribution · Delivery docket',
      art: 'scanner',
      opening:
        'A site orders twelve packs and signs for ten. Who decides what goes on the invoice? We help dispatch and accounts check the two records together and flag what needs a decision. Would you like to try a two-minute example?',
      demo: 'Check the docket',
      result:
        'At €45 a pack, ten support a €450 draft before VAT. Leave €90 open or hold the invoice if the customer requires full delivery.',
      next: 'How often do part deliveries happen, and who can approve the amount?',
    },
    {
      id: 'job',
      label: 'Field service · Job sheet',
      art: 'clipboard',
      opening:
        'When the office takes a call-out payment, how does accounts spot it on the fitter’s job sheet? We help the two teams match the job and payment before a bill goes out. Would a quick example be useful?',
      demo: 'Check the job sheet',
      result:
        'An €80 call-out was paid at booking. A €235 job sheet leaves €155 before VAT for accounts to check.',
      next: 'Who tracks down an unmatched payment, and how long did the last one take?',
    },
    {
      id: 'order',
      label: 'Wholesale · Order email',
      art: 'inbox',
      opening:
        'If a café asks for six of the usual decaf, does everyone on the order desk know whether that means boxes or cases? We flag missing details for the person taking the order. Could I show you what a draft clarification looks like?',
      demo: 'Check the order',
      result:
        'Six boxes cost €108. Six cases cost €432. Ask which size the buyer wants before dispatch. The difference is not a saving.',
      next: 'When did a pack size last cause a return, and what did it cost to put right?',
    },
  ],
  concerns: [
    [
      '“You’re new. Where’s the proof?”',
      'That’s a fair question. This example shows how the process could work. What evidence would you need before trusting us with one handover? We can ask our delivery lead to agree a small test with a clear stopping point.',
    ],
    [
      '“Someone else quoted less.”',
      'Does the lower price cover the same checks, licences, training and first year of support? If it meets your needs at a lower cost, I’d take it.',
    ],
    [
      '“We can’t share our data.”',
      'Could we start with made-up examples? Before using live records, we’d agree who needs access, where they work and when access ends. If your policy rules that out, let’s leave it there.',
    ],
    [
      '“Who will do the work?”',
      'Before you sign, we’ll identify the delivery lead and proposed engineers, where they work and what access they need. I’ll ask our owner to confirm the people available for this job.',
    ],
    [
      '“We don’t need another subscription.”',
      'Is there a one-off change that would solve it? We can start by checking the software you already pay for, then price a small build if there’s still a gap.',
    ],
    [
      '“We’re too busy right now.”',
      'Understood. Would you like to agree a better time, or shall we leave it here?',
    ],
  ],
}
