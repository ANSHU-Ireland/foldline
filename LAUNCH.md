# Launching Foldline in Ireland

**Current status — private release candidate.** The app, client portal and team dashboard work together. The test data is fictional. This package contains no company registration, domain, production credentials, customer records or external delivery account. Use the existing preview for evaluation only.

## Sales release

Use the [security record](SECURITY.md), [hosting and GitHub instructions](OPERATIONS.md) and [sales privacy checklist](SALES-PRIVACY.md) with this checklist. Customer test records are fictional. The server-side company directory contains public corporate filings. Review [its provenance and permitted scope](LEAD-SOURCES.md) before enabling weekly generation. Confirm the price, service capacity, Irish adviser and any contractor arrangements before making commitments. The application supports self-booking and assisted booking. An operator must share approved invitations and manage any follow-up.

## 1. Owner and adviser

- [ ] In **Admin → Website → Engineering network**, retain only confirmed work histories with permission to mention them. Check outside-work approvals, confidentiality, project staffing and access permissions. Keep the employer disclaimer on About. Add a named lead and bio only with agreement.
- [ ] Use the [search launch guide](SEARCH.md). Confirm the public address, set `SEARCH_INDEXING=true` only on the live site and check the crawler rules, sitemap, title, preview card and Search Console verification.

- [ ] Check the proposed name with [CRO](https://core.cro.ie/), [IPOI](https://www.ipoi.gov.ie/) and [EUIPO](https://www.euipo.europa.eu/). Confirm the business identity, right to use the brand and domain, Irish location, integration capabilities and ownership terms before marketing.
- [ ] Enter the legal name including company form, registration details, registered office, public email and phone under **Admin → Website** on the production installation. Add VAT details where applicable. Verify the footer, contact and privacy pages on a phone. Blank fields stay hidden. Irish registration wording assumes the business is registered in Ireland.
- [ ] Confirm fees, VAT treatment and scope. The proposed business prices exclude VAT. The free 30-minute call is distinct from the optional €490 review. The market plan calls the €1,950 offer an automation sprint. Customers see **Task automation**. A custom build starts at €5,900. Verify margins and ongoing charges before quoting.
- [ ] Review the [DPC transparency requirements](https://www.dataprotection.ie/en/organisations/know-your-obligations/transparency) with your adviser. Confirm purposes, lawful bases, controller and contact details, recipients, processors, international transfers, retention, complaints and rights. Adjust the notice in src/Site.jsx and rebuild if needed. Assign responsibility for access requests, deletions and the promised review of closed records within 12 months.
- [ ] Check the five blog articles against their original sources and dates. Appoint an editor. The demo uses fixed examples and human decisions. Never use real records or present the demo as a live connection to a client’s systems.

## 2. Hosting and access

1. Use a single Node.js 24 process with an encrypted, backed-up persistent disk. Run `npm ci` and `npm test` before installing the release. The test command also builds the app. A static host alone cannot serve the booking and message system.
2. Follow [BACKEND.md](BACKEND.md) for deployment. Set `NODE_ENV=production`, a unique secret `ADMIN_PASSWORD`, the canonical HTTPS `PUBLIC_ORIGIN`, and `DATA_DIR` on a dedicated persistent volume outside the release. Run `npm start` as a restricted service account. Configure HTTPS, one canonical hostname, appropriate proxy headers, request limits and monitoring. Keep logs free of credentials and personal information.
3. Keep the owner password private and create separate sales logins in **Sales → Team**. Enforce named identities and MFA at the hosting layer on both `/admin` and `/api/admin`, including every subpath. Leave customer paths reachable. Test logout, password rotation and private-link replacement. A client link grants access to the bearer, so verify identity first when replacing one.
4. Sign in, enter the reviewed settings and run `npm run check:launch` with the same environment and account. This is a local check for configuration, company fields, database health and the build. Address any CHECK lines. It cannot verify DNS ownership, operator identity, legal compliance, TLS routing, inbox delivery, backups or customer understanding.
5. Restore an encrypted backup in isolation. Verify conversations, bookings, settings, unpublished articles and deletion history. Record recovery time, the last recoverable point and the person responsible. Restrict access to backups, exports and recovery copies. Never restore revoked links without review.

## 3. Operations and customer acceptance

- [ ] Rehearse [sales onboarding](BACKEND.md) in staging with two synthetic reps in separate browser profiles. Check private setup, account isolation, transfer, qualification, owner approval, reset and suspension. Confirm revoked booking links fail and existing calls still have cover. Check the buyer PDF, demo, published prices and internal claims against current terms and [supplier sources](COMPETITIVE-RESEARCH.md).
- [ ] Block unavailable dates under **Schedule**, including extra holiday closures. One calendar supports one call at a time. Assign a team member to ring clients and check **Inbox** and **Schedule** throughout the working day. Agree a response target and cover for absences.
- [ ] Staff email alerts are optional and off by default. To use them, complete the provider and privacy checks in BACKEND.md and verify actual receipt with an approved test. Clients receive a private link on screen. The system sends no client emails, texts or reminders. Advise clients to keep that link safe and to replace calendar entries after changes.
- [ ] Run two rounds of six sessions with Irish business users. Use CUSTOMER-RESEARCH.md and Foldline-UAT.xlsx. Record first wrong turns, unaided completion, time, confidence and defects. Include real iPhone and Android devices, keyboard, screen reader and zoom checks. Confirm the printed estimate on paper or PDF.
- [ ] Test from outside the hosting network with synthetic details. Send an enquiry, reserve the same slot from two sessions, check only one booking succeeds, exchange a reply, inspect internal note privacy, move and cancel a call, rotate a link and delete the test data. Save a draft, check it stays private and verify a published post and /feed.xml, /sitemap.xml and article sharing on the live origin.
- [ ] Fix and repeat affected checks. Stop if someone sees another conversation, an unconfirmed booking appears, an essential task is inaccessible or a participant believes the demo actually sends an invoice. Obtain product and operational sign-off before promoting the public address.

## 4. First month

Check unresolved enquiries and missed calls daily. Each week review qualified enquiries, attendance, proposals, paid work, time to reply, cancellations and causes of lost work. Keep synthetic tests out of totals. The site has no advertising trackers and collects no visitor denominator. A booking count alone cannot show conversion lift. Review fees and support capacity after the first real project.

For rollback, pause new submissions at the proxy, take a consistent snapshot and restore the last tested build against a compatible database. Reconcile intervening bookings, erasures and access changes before reopening. Never overwrite live client records with the demo or test database.
