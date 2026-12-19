// Service-specific answers, linked to live project fees and published reading.
export const buyers = {
  'workflow-automation': {
    question: 'What does workflow automation cost in Ireland?',
    scope:
      'That covers one repeatable job between two compatible tools. For example, we could match a delivery docket to an order and prepare a draft for accounts. Extra licences or hosting are priced separately.',
    test: 'Is it worth automating?',
    answer:
      'Time ten dockets, including corrections. If a team processes 500 a month and saves four minutes each, that frees up about 33 hours a month. At €30 an hour, that time is worth €1,000. It only turns into a cash saving if spending falls, for example through less overtime.',
    article: 'time-saved-by-ai',
    link: '/demo#calculator',
    action: 'Use your own figures',
  },
  'custom-software': {
    question: 'When is a custom tool worth paying for?',
    scope:
      'That covers a working example for one team, a secure sign-in, training and the source code. Moving old records or connecting more systems needs a separate estimate.',
    test: 'Would a shared sheet still work?',
    answer:
      'Ask a dispatcher and a technician to update the same job. If a shared sheet with protected columns and a clear owner solves the problem, keep it. A custom tool makes more sense when people need different access, a history of changes or checks that prevent duplicate billing.',
    article: 'time-saved-by-ai',
    link: '/industries/field-services',
    action: 'See the field service example',
  },
  'ai-implementation': {
    question: 'Can we try AI without giving it our whole inbox?',
    scope:
      'We can use that session to map one task, identify the information it needs and agree how to test the results. Any software build or AI usage is quoted separately.',
    test: 'What should the first test include?',
    answer:
      'Use three fictional messages. Give one a clear request, leave a quantity out of the second, and ask for a refund in the third. Check that the tool drafts a reply, asks for the missing detail and passes the refund to a person. Keep permission to send switched off during the trial.',
    article: 'ai-inbox-permissions',
    link: '/demo?example=order',
    action: 'Try the order email',
  },
  'systems-integration': {
    question: 'Can we keep our accounts software?',
    scope:
      'First we check what your plan allows. If the software supports only a spreadsheet import, a checked daily file might be enough. Subscription upgrades and extra connections are separate costs.',
    test: 'What happens if the connection drops?',
    answer:
      'Try sending the same test order twice after a failed transfer. Check that accounts gets one order, that the reference matches and that an unfinished job stays visible to the person responsible. Ask to see how to retry a transfer safely.',
    article: 'test-an-ai-agent',
    link: '/services/workflow-automation',
    action: 'See a docket-to-invoice workflow',
  },
  logistics: {
    question: 'Can accounts invoice a part delivery?',
    scope:
      'A practical starting point is matching a signed delivery docket to a single order. Extra depots, file formats or systems may change the quote.',
    test: 'Check the customer agreement first',
    answer:
      'In our Cork example, the driver delivered 10 of 12 packs at €45 each. If the customer accepts part billing, accounts can approve €450 before VAT and leave €90 open. Otherwise, hold the invoice until dispatch confirms the balance. A missing signature should always go back for review.',
    article: 'ai-delivery-dockets',
    link: '/demo?example=delivery',
    action: 'Check the Cork delivery',
  },
  'field-services': {
    question: 'How do we stop a call-out being charged twice?',
    scope:
      'For a first version, keep the job number, parts, time and payment status in one place. We confirm any cost for connecting the payments system before work starts.',
    test: 'Match the booking to the job sheet',
    answer:
      'In our Galway example the fitter records €80 for the visit, €120 for labour and €35 for parts. The booking shows the customer already paid €80. Matching the two records leaves €155 before VAT for accounts to check. If the references disagree, the office needs to see both records.',
    article: 'time-saved-by-ai',
    link: '/demo?example=job',
    action: 'Check the Galway job',
  },
  'professional-services': {
    question: 'Which parts of client onboarding can we automate?',
    scope:
      'Start with one handover, such as creating a job checklist from an approved enquiry. Before quoting we agree which tools and records your team will use.',
    test: 'What stays with the practice?',
    answer:
      'A checklist can flag a missing document and draft a reminder. A staff member checks the recipient and signs off the request. Keep identity checks, conflicts and the decision to accept an engagement with the people responsible for them. Try a fictional client with a similar name to an existing one.',
    article: 'ai-inbox-permissions',
    link: '/services/ai-implementation',
    action: 'Explore a limited inbox trial',
  },
}
