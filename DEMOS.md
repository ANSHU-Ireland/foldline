# Foldline demo guide

## Review and integration

For a quick review open Foldline-Preview.html in a browser with JavaScript enabled. The offline preview includes the same guided examples, rules and estimate with sample prices. Its contact buttons show a preview only. Generate a fresh copy from the project root with `node scripts/demo-preview.mjs` after installing dependencies.

For the full Windows app, extract the ZIP in a fresh folder. Install Node 24, double-click START-FOLDLINE.cmd and leave the terminal open. When the server is listening open http://127.0.0.1:3000/demo?example=delivery&mode=desk. Use an unused port or stop an older preview first. See STUDIO-START.md for the existing app setup. Do not copy test records into a production database.

For a repo with separate local edits, save your work on a branch first. From the project root run `git apply --check ../Foldline-Demos.patch` with the actual location of the patch. If clean, run `git apply ../Foldline-Demos.patch`. On conflict, merge the relevant changes to src/Demo.jsx, src/Site.jsx and src/Contact.jsx manually and add the new files. Preserve your settings, database and secrets. Build and verify before deploying. The patch assumes the Foldline Studio base 71f0f90. No database migration or credentials needed for the demos.

## What to show first

| Visitor | Link on the running site | Question to try | What the sample establishes |
| --- | --- | --- | --- |
| Distribution or building supplies | /demo?example=delivery&mode=desk | What happens when 10 of 12 packs arrive? | €450 can be drafted, leaving €90 open. Remove proof and the whole €540 waits. |
| Maintenance or field service | /demo?example=job&mode=desk | What if the payment belongs to a different visit? | €235 less a verified €80 leaves €155. A mismatch or uncleared receipt stops the draft. |
| Wholesale or food supply | /demo?example=order&mode=desk | Does six mean boxes or cases? | Compare €108 with €432. Ask Orla before picking. A possible repeat overrides both choices. |

These are fictional examples before VAT. No model inference, customer files, live stock, payment processing or email delivery are involved. A hold is a valid outcome. The amounts illustrate work awaiting a decision and cannot be counted as realised savings.

## Research and conversion decisions

- [Consulting.ie logistics](https://www.consulting.ie/logistics) and [service firms](https://www.consulting.ie/service-firms) lead with sector language, a recurring booking action and a recognisable example workspace. Both public pages show Byrne Supplies and lists of operating records. Foldline can start one step closer to a particular person’s task. Give a dispatch manager a signed docket and give a fitter an actual bill to check. Send the relevant example link directly from a sales conversation.
- [LogOS](https://www.consulting.ie/logos) places invoicing in the context of existing records and balances. Keep the receipt and the decision together. A reviewer can reconstruct Foldline’s numbers, test a failure and see who should act next. Avoid presenting a simulation as a customer implementation.
- [Consulting.ie roadmap](https://www.consulting.ie/roadmap) offers a personalised next step delivered to an inbox. Foldline offers a local sample download with questions for the team before asking for details. The commercial hypothesis is that a manager who can share the outcome internally is better prepared for a call. This is a hypothesis from public page content. Competitor conversion rates and private workflows were not available.

Familiar documents make the problem easier to recognise. The guided route lowers the initial effort. Editing a figure gives a visitor control and immediate feedback. Reversible choices and visible holds let a sceptical buyer test a boundary. A downloadable note supports an internal discussion without an email gate. After the outcome offer a free call and a written route. The editable enquiry uses an approved topic only. No simulated amounts or calculator inputs pass to the form. Keep the separate cost calculator because the value of staff time and invoice timing are different decisions. A negative first year is visible. Pricing comes from the website settings, using custom software for the job sheet and task automation for the other two examples.

## Steven’s first conversation

“Which of these looks closest to your week? Can you walk me through the last time it went wrong, without naming the customer? Who was waiting, and what did they have to check?”

1. Ask which inbox, job sheet or accounts package holds the evidence. Note where the same detail gets entered twice.
2. Agree on one stop condition and who releases it. Ask for weekly volume, minutes spent checking and the cost of the current process. Use a range if uncertain.
3. Recalculate with the buyer’s conservative numbers, including ongoing fees. Establish whether saved time can actually be reused. Recommend a smaller change if the figures do not support a build.
4. Agree a single acceptance test and next step. For example, “Given a signed docket for ten packs and permission to part bill, accounts receives a €450 draft. Without the signature, nothing is posted.” Confirm the person responsible and a date. Ask for permission before any follow-up.

## How to validate after launch

Start with moderated sessions across the three sectors. Ask people to find their own job, predict the result, stop an unsafe transaction, share the sample and explain what booking will send. Record hesitations and mistaken assumptions. Do not prompt until they have attempted it. A visitor mistaking the example for a live transaction is a release issue.

Compare a guided link with the editable link within the same sector and traffic source. Agree the observation period and minimum useful difference before deciding. Track qualified calls attended per unique demo visitor as the primary measure if consent and measurement allow. Check misdirected enquiries, no-shows and contact completion alongside it. Without tracking, ask during calls what brought people in and report counts only. There is no new tracking or automatic outreach in this release.

## Checks

Run `npm test` with Node 24. With Python Playwright, Chromium and local loopback available, run `python tests/desk.py` and `python tests/public.py` after the build. The desk suite checks 320, 390 and 1360 pixel widths, direct links, changes, downloads, reset, price context, booking-to-message handoff and an unknown demo parameter. Screenshots are in evidence/desk. Browser tests use temporary local data. Run the existing launch checks against the actual deployment, including live prices, domain, calendar, mail and privacy notices, before inviting prospects.
