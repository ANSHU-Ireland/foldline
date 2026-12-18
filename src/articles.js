// Initial issue of the Foldline blog. Publication dates belong to Foldline.
// The date of each study or statement appears in the article itself.
export const articles = [
  {
    slug: 'ai-delivery-dockets',
    title: 'The order says 12. The docket says 10. Could AI catch it?',
    category: 'Paperwork',
    date: '2026-12-17',
    summary:
      'Checking documents against records is showing up in new AI research. Here’s a delivery you can use to test the idea at your own desk.',
    sections: [
      {
        title: 'A short delivery on a busy Friday',
        paragraphs: [
          'Picture a builders’ merchant in Cork. A customer ordered 12 packs of insulation at €45 each. The driver left ten and marked two for a second run. Accounts has the order open for €540 before VAT. What should happen next?',
          'The signed docket supports €450 of goods delivered. That leaves €90 to explain. Whether accounts can invoice the first ten now depends on the agreement with the customer. A useful system flags the difference and leaves that decision to the person who knows the account.',
        ],
      },
      {
        title: 'What changed this December?',
        paragraphs: [
          'In its 15 December 2026 Economic Index release, Anthropic identified over 200 tasks that went from little or no measurable share of Claude conversations to a steady share since October 2025. One was checking source documents against data for errors.',
          'That tells us what people are trying with one provider’s tools. It says nothing about how many mistakes the software caught. A trial with your own paperwork can answer that question.',
        ],
      },
      {
        title: 'Try three deliveries',
        paragraphs: [
          'Make up three dockets. Use one exact match, one short delivery and one with no order number. Ask the tool to find the order reference, the item and the quantity delivered, and show where it found each detail.',
          'Use a simple calculation to compare quantities and prices. AI may help read a handwritten note. A spreadsheet can do the sums. If the order number is missing, the safe result is a question for dispatch. Count any guesses as errors.',
        ],
      },
    ],
    takeaway:
      'Ask to see what happens when the paperwork disagrees. A good demonstration should let you inspect the original figures and stop a draft before it goes to the customer.',
    sources: [
      {
        title: 'Anthropic Economic Index data release, 15 December 2026',
        url: 'https://www.anthropic.com/research/economic-index-data-release-december-2026',
      },
    ],
  },
  {
    slug: 'ai-inbox-permissions',
    title: 'Before you let an AI assistant into the office inbox',
    category: 'Data protection',
    date: '2026-12-17',
    summary:
      'A request to sort new enquiries could give a tool access to years of private emails. Ireland’s data protection regulator has raised a specific concern.',
    sections: [
      {
        title: 'Who else is in that mailbox?',
        paragraphs: [
          'A shared inbox might hold a request for a quote, a photo of a customer’s home and a message about a colleague’s sick leave. Only one of those belongs in a queue for the person pricing jobs.',
          'An AI agent is software that can take steps on your behalf. Depending on the permissions you grant, it might read old messages, open attachments or send a reply. Those are three separate decisions for the business.',
        ],
      },
      {
        title: 'What the Irish regulator said',
        paragraphs: [
          'On 4 December 2026, Ireland’s Data Protection Commission said it had secured commitments from several companies that they would keep private communications out of AI model training. The Commission highlighted people who correspond with an account holder and may be unaware that an agent could access their messages.',
          'The statement deals specifically with training, where a provider uses data to develop its models. You still need to understand what a service reads to answer a request, how long it keeps the information and who else can see it.',
        ],
      },
      {
        title: 'Start with an empty test inbox',
        paragraphs: [
          'Write five fictional enquiries. Give the assistant access to that inbox alone and ask it to prepare replies for review. Check that it cannot send mail, open the wider filing system or read unrelated conversations.',
          'Before using real messages, get the provider’s terms in writing. Check access, retention, deletion and training settings. Ask your data protection adviser to review your intended use and what customers need to know.',
        ],
      },
    ],
    takeaway:
      'Ask the supplier to show the permissions screen and demonstrate how to disconnect the tool. A named member of your team should know how to do both.',
    sources: [
      {
        title: 'Data Protection Commission, statement on AI agents and model training, 4 December 2026',
        url: 'https://www.dataprotection.ie/en/news-media/latest-news/dpc-statement-ai-agents-other-personalised-intelligence-tools-and-ai-model-training',
      },
      {
        title: 'Data Protection Commission, AI, Large Language Models and Data Protection, 18 July 2024',
        url: 'https://www.dataprotection.ie/en/dpc-guidance/blogs/AI-LLMs-and-Data-Protection',
      },
    ],
  },
  {
    slug: 'irish-business-ai',
    title: 'How many small Irish firms are actually using AI?',
    category: 'Irish business',
    date: '2026-12-17',
    summary:
      'Roughly one in six small businesses in the CSO survey used AI in 2025. The most useful clue for a first project is where firms put it to work.',
    sections: [
      {
        title: 'Read the figures by company size',
        paragraphs: [
          'Ireland’s Central Statistics Office published its 2025 enterprise figures on 6 February 2026. Some 17.2% of small enterprises reported using AI. That rose to 28.6% for medium businesses and 57.7% for large ones.',
          'The survey covers manufacturing, construction and selected services, with at least ten people working in each business. If you have four people in the office and two vans on the road, it cannot tell you how many firms like yours use AI.',
        ],
      },
      {
        title: 'Start with the office work',
        paragraphs: [
          'Across all sizes in the survey, 7.8% of enterprises used AI for administration, the most common purpose. Some 4.7% used it for accounting or financial management. A business could report several uses, so the percentages overlap.',
          'For a maintenance firm, the opportunity might be between a fitter finishing a job and accounts getting a complete job sheet. A missing purchase order number can leave a perfectly good day’s work sitting unbilled.',
        ],
      },
      {
        title: 'Follow ten jobs through the office',
        paragraphs: [
          'Ask the team to mark every time they typed the same detail twice, rang someone for a missing reference or waited for a signature. Find the most frequent delay. Write down what it costs in staff time and how many days it adds to billing.',
          'If the same box is always empty, try making it compulsory on the job sheet. If the detail arrives in dozens of different emails, a tool that picks it out for someone to confirm may be worth testing.',
        ],
      },
    ],
    takeaway:
      'Bring one delayed job to the next team meeting. Ask where it stopped and what single change would have let it move on.',
    sources: [
      {
        title:
          'CSO, Information Society Statistics – Enterprises 2025, Artificial Intelligence, 6 February 2026',
        url: 'https://www.cso.ie/en/releasesandpublications/ep/p-isse/informationsocietystatistics-enterprises2025/artificialintelligence/',
      },
      {
        title: 'CSO, survey coverage and background notes, 6 February 2026',
        url: 'https://www.cso.ie/en/releasesandpublications/ep/p-isse/informationsocietystatistics-enterprises2025/backgroundnotes/',
      },
    ],
  },
  {
    slug: 'test-an-ai-agent',
    title: 'Can you trust an AI assistant to book a job?',
    category: 'Testing AI',
    date: '2026-12-17',
    summary:
      'A computer task test in Stanford’s 2026 AI Index shows why a smooth demonstration is only the first check. Try these four booking requests.',
    sections: [
      {
        title: 'What a test score can tell you',
        paragraphs: [
          'Stanford’s 2026 AI Index reports that success on OSWorld, a set of practical computer tasks, rose from 12% to about 66%. The test asks AI assistants to use software to complete jobs across different computer systems.',
          'That is a sizeable improvement, with roughly a third of attempts still falling short. You cannot apply the percentage to your own bookings. The diary, rules and consequences of an error in your business are different.',
        ],
      },
      {
        title: 'Put four requests in a practice diary',
        paragraphs: [
          'First, offer a fictional customer a free Tuesday morning slot. Check the date, address and length of the visit. Then send the same request twice. You should still see one job.',
          'Next, ask for a time when the fitter is already on another call. The assistant should offer alternatives. Finally, send a message saying “same time next week” with no previous booking. It should ask for the missing date and time.',
        ],
      },
      {
        title: 'Decide what would stop the trial',
        paragraphs: [
          'A spelling mistake in a draft might take five seconds to fix. A confirmation sent to the wrong household could expose personal information. Record these separately. One serious error is reason enough to stop and investigate.',
          'Keep the practice diary separate from live bookings. Give a member of staff the final say on any message going out. Once you have fixed a problem, run a fresh set of examples as well as the ones that failed.',
        ],
      },
    ],
    takeaway:
      'A good result can be a question. Give the assistant credit for asking a person to decide when the information is incomplete.',
    sources: [
      {
        title: 'Stanford Institute for Human-Centered AI, 2026 AI Index Report, technical performance',
        url: 'https://hai.stanford.edu/ai-index/2026-ai-index-report',
      },
    ],
  },
  {
    slug: 'time-saved-by-ai',
    title: 'What is an hour saved on admin actually worth?',
    category: 'Costs',
    date: '2026-12-17',
    summary:
      'Teams report saving time with AI. A worked example shows how checking drafts, licence fees and quiet weeks can change the figures for a small business.',
    sections: [
      {
        title: 'Ask who measured the time',
        paragraphs: [
          'In its 15 December 2026 report, Anthropic said the Claude users it interviewed in both April and October estimated that AI could handle 44% of their tasks independently in October, up from 36% in April. These were users’ judgements. A ten-minute task and a two-day task can each count as one.',
          'A UK Government Digital Service trial published on 2 June 2025 reported an average saving of 26 minutes a day with Microsoft 365 Copilot. The survey drew 7,115 responses. Staff estimated the time themselves, and an Irish accounts office may have a very different working day.',
        ],
      },
      {
        title: 'Do the sums on one job',
        paragraphs: [
          'Imagine a team handling 60 order emails a week. Each takes six minutes. With a draft prepared for them, staff still spend two minutes checking and correcting each order. The difference is four minutes per order, or four hours a week.',
          'At an illustrative staff cost of €30 an hour over 46 working weeks, that frees time valued at €5,520 a year. Allow €60 a month for the software and the figure falls to €4,800 before setup, training and maintenance.',
        ],
      },
      {
        title: 'Where would the four hours go?',
        paragraphs: [
          'If the team can use that time to clear a backlog, send invoices sooner or reduce paid overtime, pick one of those outcomes to measure. A salary bill can stay exactly the same even when the work takes less time.',
          'Run the comparison for a normal week and a busy one. Include the awkward orders and any time another colleague spends correcting mistakes later.',
        ],
      },
    ],
    takeaway:
      'Measure one outcome alongside minutes saved. For accounts, try counting completed jobs still waiting for an invoice at close of business each Friday.',
    sources: [
      {
        title: 'Anthropic Economic Index, Undercurrents, 15 December 2026',
        url: 'https://www.anthropic.com/research/economic-index-december-2026-report',
      },
      {
        title: 'UK Government Digital Service, Microsoft 365 Copilot experiment, 2 June 2025',
        url: 'https://www.gov.uk/government/publications/microsoft-365-copilot-experiment-cross-government-findings-report/microsoft-365-copilot-experiment-cross-government-findings-report-html',
      },
    ],
  },
]
