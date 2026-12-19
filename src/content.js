export const services = [
  {
    name: 'Workflow automation',
    slug: 'workflow-automation',
    art: 'scanner',
    short:
      'Take repetitive admin off your team’s desk. We connect the steps between an email arriving, a job being opened and an invoice going out.',
    example: 'From delivery docket to draft invoice',
    steps: [
      'A signed docket arrives in a shared inbox. The system matches it to an open order using the job number.',
      'A failed match goes back to dispatch with the missing detail highlighted. A match creates a draft in your accounts system.',
      'Accounts checks the total and releases the invoice. The order record shows who approved it and when.',
    ],
    outcome: 'Compare minutes per docket, corrections and time to invoice before and after the trial.',
    tier: 1,
  },
  {
    name: 'Custom software',
    slug: 'custom-software',
    art: 'clipboard',
    short:
      'Replace a shared spreadsheet or a patchwork of apps with a tool built for the job. Give each person the right view of live work.',
    example: 'One job board for the office and the field',
    steps: [
      'The office creates a job once and assigns a technician, a site and a due date.',
      'The technician sees a short mobile checklist and records parts, time and sign-off on site.',
      'Completed jobs return to an office queue for review. Managers can trace outstanding work without ringing each team.',
    ],
    outcome: 'Track repeat visits, overdue work and the time between job completion and billing.',
    tier: 2,
  },
  {
    name: 'AI implementation',
    slug: 'ai-implementation',
    art: 'inbox',
    short:
      'Use AI to read documents, find answers and prepare drafts. Keep sensitive decisions with your team and measure errors before rollout.',
    example: 'A first pass through a crowded inbox',
    steps: [
      'We take a few sample enquiries with names removed and agree which ones need a person straight away.',
      'The assistant suggests a category, finds the relevant policy and drafts a reply with its sources.',
      'Staff edit or reject each suggestion. We try fresh examples to catch wrong answers and messages that need a person.',
    ],
    outcome: 'Measure first response time, the proportion of drafts accepted and incorrect suggestions.',
    tier: 0,
  },
  {
    name: 'Systems integration',
    slug: 'systems-integration',
    art: 'inbox',
    short:
      'Enter a customer’s details once. Keep sales, accounts and the jobs diary up to date when an order changes.',
    example: 'A clean handover from sales to delivery',
    steps: [
      'A customer accepts a quote. The software checks the customer number against accounts.',
      'If the details match, a job sheet goes to the right team. If the job already exists, a colleague checks it first.',
      'Sales gets a link to the job. If the accounts system is offline, the team can see which orders still need to go through.',
    ],
    outcome: 'Count duplicate records, missed handovers and time taken to create a project.',
    tier: 1,
  },
]

export const sectors = [
  {
    name: 'Logistics & distribution',
    slug: 'logistics',
    art: 'scanner',
    short:
      'Match orders to proof of delivery, flag missing paperwork and give accounts a clear path to billing.',
    example: 'Where did that order go?',
    steps: [
      'Bring order numbers from emails and the transport system into the day’s delivery list.',
      'Link signed delivery documents to the correct jobs. Route short deliveries and damage notes to the dispatcher.',
      'Show accounts a list of billable deliveries with supporting documents attached.',
    ],
    outcome:
      'Start with one route. Compare unbilled deliveries and average days to invoice over a fortnight.',
    tier: 1,
  },
  {
    name: 'Field services',
    slug: 'field-services',
    art: 'clipboard',
    short:
      'Bring bookings, field notes, recurring visits and sign-offs into one view for your office and mobile teams.',
    example: 'Keeping service visits on schedule',
    steps: [
      'Start with a list of equipment and flag any overdue visits by site.',
      'Prepare the job sheet with the last visit’s notes. Let the technician capture evidence on site.',
      'Send the completed record for sign-off and calculate the next service date using the agreed interval.',
    ],
    outcome:
      'Try it with a single crew and track missed visits, incomplete records and time spent typing up notes.',
    tier: 2,
  },
  {
    name: 'Professional services',
    slug: 'professional-services',
    art: 'inbox',
    short:
      'Collect the right information up front and keep client files, open requests and deadlines in sync.',
    example: 'Taking on a new client',
    steps: [
      'A new enquiry creates a checklist based on the type of engagement.',
      'The team can see which documents are missing and review a draft follow-up before it goes out.',
      'Once the team approves a new client, the project owner sees a complete file and the next deadline.',
    ],
    outcome: 'Count the days to the first piece of work and the number of emails per new client.',
    tier: 1,
  },
]
export const tiers = [
  {
    name: 'Workflow review',
    key: 'reviewPrice',
    summary: 'Find out which process to tackle first.',
    includes: [
      'A working session with your team',
      'A step-by-step map of the job',
      'A written plan and a fixed quote',
    ],
    scope: 'One process, reviewed remotely. Take the plan away or ask us to build it.',
  },
  {
    name: 'Task automation',
    key: 'automationPrice',
    summary: 'Automate one repeatable job.',
    includes: [
      'One routine job across two tools',
      'Checks for mistakes and a test run',
      'Team walkthrough and handover',
    ],
    scope: 'For two tools that can already share information. We check this with you before quoting.',
  },
  {
    name: 'Custom software',
    key: 'softwarePrice',
    summary: 'Build a tool around your operation.',
    includes: [
      'A working example of one task',
      'A secure sign-in for your team',
      'Set-up, source code and training',
    ],
    scope: 'For one team. We quote separately if you need to move old records or link more systems.',
  },
]
export const processSteps = [
  [
    'Walk us through the work.',
    'Bring a real example to a free 30-minute call. We’ll trace where time goes, what gets entered twice and which decisions need a person.',
  ],
  [
    'Agree a scope and a price.',
    'Choose a measurable outcome. We put the features, responsibilities, timeline and fixed fee in writing before development starts.',
  ],
  [
    'Test it with your team.',
    'We build in short stages. Your team tries the software on representative jobs and flags anything we’ve missed before it goes live.',
  ],
  [
    'Make it yours.',
    'We set it up, train your team and hand over the code, instructions and passwords. Ongoing support is available if you want it.',
  ],
]
export const questions = [
  [
    'What happens on the free call?',
    'We spend 30 minutes looking at one task you would like to improve. You’ll come away with a suggested next step, even if a small change to your current tools is all you need. There’s no obligation to book a paid review.',
  ],
  [
    'Do we need to replace our existing software?',
    'Usually we can keep it. We’ll check what your subscriptions allow, how your tools can share information and whether a spreadsheet will do. We’ll explain any extra licence costs before you commit.',
  ],
  [
    'How long will a project take?',
    'Allow about two to four weeks for a straightforward automation once access is in place. Custom software depends on the scope. We agree milestones and a target launch date in the proposal.',
  ],
  [
    'Will we own the software?',
    'Our proposed terms give you the code we write for you once the final bill is paid. Third-party services, open-source libraries and pre-existing tools keep their own licences. We list those in the handover.',
  ],
  [
    'What about security and personal data?',
    'We agree what information is needed, who can see it and when we’ll delete it. For AI work, we check how suppliers use your data with you before sending any live information. Please keep sensitive records out of the initial enquiry.',
  ],
  [
    'Are there ongoing costs?',
    'You may pay monthly fees for hosting, AI usage or software licences. We estimate those separately and set up accounts in your name where possible. There is no required Foldline retainer.',
  ],
]

// Company names describe the experience of people offering to contribute to projects.
export const networkFields = ['Meta', 'Google', 'Microsoft', 'J.P. Morgan'].map((name, i) => [
  'network-' + i,
  'Workplace ' + (i + 1),
  50,
  null,
  name,
])
export const optionalCopy = (key) => key.startsWith('network-')

// Stable keys shared between the publishing form, server validation and public renderer.
export const copyGroups = [
  [
    'Service summaries',
    'These appear on the homepage and individual service pages.',
    services.map((s) => ['summary-' + s.slug, s.name, 450, 4, s.short]),
  ],
  [
    'Industry summaries',
    'Outline the problems you solve for each sector.',
    sectors.map((s) => ['summary-' + s.slug, s.name, 450, 4, s.short]),
  ],
  [
    'FAQ answers',
    'Review terms, timings and ownership before launch.',
    questions.map(([q, a], i) => [
      'answer-' + ['intro', 'tools', 'timeline', 'ownership', 'security', 'fees'][i],
      q,
      800,
      5,
      a,
    ]),
  ],
  [
    'Engineering network',
    'Only publish experience you can verify and have permission to share. Leave a workplace blank to remove it. A named project lead appears on About when both details are filled in.',
    [
      ...networkFields,
      ['network-lead', 'Project lead’s name', 80, null, ''],
      ['network-bio', 'Role, relevant experience and responsibilities', 520, 4, ''],
    ],
  ],
]
export const answerFields = copyGroups[2][2]
