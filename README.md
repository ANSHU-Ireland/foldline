# Foldline

Read [the January 2027 release instructions](STUDIO-START.md) and [the conversion study](CONVERSION.md) first. Older release notes refer to previous archives.

Foldline is a proposed Irish consultancy for AI implementation, workflow automation, integration and custom software. The name describes how separate steps in a business process can meet along a single line. The folded F appears on an illustrated docket scanner, service clipboard and order envelope. Each leads to the matching sample job.

## Freelance sales · 20 December 2026

Sign in as the owner at `/admin/sales#team`. In **Team**, create a login for each verified salesperson and share the single-use setup link privately. After activation select **Refresh team**, review the sales notes and assign accounts. Each person returns to `/admin/rep` with their own work email and password. See [onboarding and offboarding](BACKEND.md) and [hosting controls](OPERATIONS.md) before granting access. Never share the owner password or the full release archive with a rep.

Use **Funnel** to inspect progress and **Pitch kit** to practise a buyer scenario, compare suppliers and answer objections. The [buyer PDF](Foldline-Pitch.pdf) is for approved conversations. Keep the [slides with speaker notes](Foldline-Pitch.pptx), [printable field guide](Foldline-Field-Guide.pdf), [editable guide](FREELANCE-SALES.md) and [competitive research](COMPETITIVE-RESEARCH.md) internal. Check the static files against current prices and terms after changes. Reps hand qualified opportunities to the owner for proposals and signing. A signed one-off project counts as won work and contributes €0 to ARR.

## Branding and search · 19 December 2026

The homepage links three physical examples to working software simulations. The hardware is illustrative. Seven service and industry guides answer buyer questions using the live fees. Their related reading links appear while the selected articles are published. Use `src/buyers.js` to update the examples.

- Under **Admin → Website → Engineering network**, confirm individual experience, availability and consent before using an employer name. Fresh installations leave employer fields blank. Clear any unsupported field. Clearing all four removes the strip and the employer paragraph. The optional project lead appears on `/about#team` once both name and bio are filled. Treat these fields as public.
- See [Search and launch checks](SEARCH.md) before going live. Keep the staging switch off. The production server can publish canonical URLs, sharing cards and structured data with the real business origin. The public search policy allows Googlebot and OAI-SearchBot and excludes GPTBot separately. Approval by a search service and search positions cannot be predicted.
- [Security record](SECURITY.md) covers the test evidence in the ZIP. Earlier release evidence and the original usability workbook are preserved. [Mobile screenshot](evidence/brand/home390.png) · [About](evidence/brand/about.png) · [Pricing example](evidence/brand/example.png) · [Blog](evidence/brand/blog.png)

## Sales release · 18 December 2026

Open `/managed` to see the recurring service offer and cost comparison. Sign in at `/admin/sales`, select a county and sector and choose **Generate leads**. Review one account, verify its fit and record contact permission before arranging a call. A weekly rule can replenish the queue from the installed company directory. The application never sends unsolicited sales messages.

- [Sales strategy](SALES-STRATEGY.md) and the release pack’s **Foldline-Sales-Strategy.pdf** and **Foldline-ARR.xlsx** describe the assumptions behind the December 2027 stretch target. The pipeline starts empty. No signed customers are assumed in the product.
- Read [Company data](LEAD-SOURCES.md), [Privacy](SALES-PRIVACY.md) and [Sales operations](BACKEND.md) before using personal data.
- Use [Operations](OPERATIONS.md) for private GitHub setup, hosting, alerts, backups and recovery. [Security and acceptance](SECURITY.md) covers the current checks. The original UAT report below records the earlier website release. That sales release’s evidence is under `evidence/sales/` in the ZIP.
- The release ZIP includes an offline Git bundle for the private repository. On a trusted workstation run `git clone Foldline-source.bundle foldline-platform` and then `git -C foldline-platform remote remove origin`. Review the initial commit, then follow Operations from the private remote setup. Skip Git initialisation and the first commit if using the bundle. This bundle contains source and setup documentation. The full ZIP also includes the reports and evidence. No account or remote was created.

## Release pack

Start with [the launch checklist](LAUNCH.md), [Irish customer research](CUSTOMER-RESEARCH.md), [the acceptance report](Foldline-UAT.pdf) and [the editable test workbook](Foldline-UAT.xlsx). The research is based on published material. The customer sessions in the workbook still need participants. This is a private build. Real company details are deliberately blank.

## First run

Use Node.js 24 with npm. From this directory run the following.

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3000 and http://localhost:3000/admin. On a clean install, the first start generates a unique admin password in `data/admin-password.txt` unless `ADMIN_PASSWORD` is set. Use the private password file for that particular installation. Client data and passwords are excluded from this package.

Run the Node server for the whole site. It serves the React pages, built assets, admin, client conversations and API from a single origin. Both `dist/` and `render/` are generated by the build. After editing code, rebuild and restart. Changes published in the admin screen appear on the next page load.

## What to do first

1. Read the Irish market and launch plan. Check the Foldline name with CRO, IPOI and EUIPO and verify the domain. The project includes no registrations, licences for a domain, public deployment or advertising.
2. In **Website**, fill in the legal name including company form, company number, registered office, contact email, phone and VAT number if applicable. Empty fields stay hidden. The registration line assumes Ireland. Confirm the availability line, introduction, About copy, three prices, service and sector summaries, and FAQ answers. All of these fields are public.
3. Check that the services, integrations, fees, delivery estimates and code ownership terms reflect what you can actually provide. The example workflows are illustrative. No customer claims or testimonials are included. Software marks describe integration targets and imply no partnership.
4. In **Schedule**, block holidays and other unavailable days. The calendar assumes one consultant, weekdays and Irish local time. Each free call takes 30 minutes. Call the submitted number at the booked time. Calendar downloads are individual event files.
5. In **Inbox**, assign an owner and follow-up date. Use status filters or the follow-up filter to decide whom to contact. Reply in Conversation. Keep team-only comments in Internal notes. Export CSV uses the current filters and omits the private conversation, notes and access link. Handle the export as personal data.
6. Have your adviser check the privacy notice and contracts, including the proposed 12-month review of closed records. Set up retention and backups. Read [BACKEND.md](BACKEND.md) for hosting, access, availability, token replacement, alert setup and recovery.

## Client journey

- Visitors choose a service or pricing option and book a call at `/book`. A message without an appointment is available at `/contact`. A booked slot disappears from availability. Concurrent submissions for a slot cannot both succeed.
- The receipt offers a private conversation link. The client must save it. It grants access to the individual conversation without an account. No client email or SMS is sent. The team can replace a lost link after verifying the client. A replaced link immediately stops working.
- The client and team can reply in the portal and view the appointment. Clients with a phone number can move or cancel a future booking. The team can also move or release it. Confirm any changes with the client. The portal refreshes periodically while visible.
- The owner inbox is the primary record. Optional staff-only Resend alerts are disabled by default. Sales logins cannot open the inbox. Protect all staff routes and APIs with individual sign-ins and MFA at the hosting layer.

## Demo and blog

- The interactive demo at `/demo` uses fictional records. Try an incomplete delivery, a paid call-out or an ambiguous order. Choose a draft or ask for help. No invoice or message is sent. The calculator at `/demo#calculator` uses the automation fee in **Website**. It estimates the value of staff time and keeps the visitor’s private figures in the page.
- Visit `/blog` to search five sourced articles. Readers can copy links and follow `/feed.xml`. For publishing, open **Blog** in the team area. Write, preview, save and publish an article, or unpublish it to retain a private copy. A saved draft never replaces the live version until publication. Initial articles in `src/articles.js` seed SQLite once per web address.

## Comparison with consulting.ie

| Observed on public pages | Foldline implementation |
| --- | --- |
| Free initial consultation | Bookable 30-minute call with live availability, plus a separate enquiry option |
| Map work, scope, deliver and iterate | Four stages with explicit acceptance and handover steps |
| Fixed quotes and client ownership | Three scoped price points, written exclusions and ownership FAQ |
| Sector-specific pitches | Logistics, field services and professional services pages with example workflows and measurement criteria |
| Buyer objections handled in FAQ | Editable FAQ answers and a direct route to a person |
| Public testimonial | Example projects pending real customer permission to share case studies |

The research covers the public sales process. The software, artwork and copy are original. The management system was designed for Foldline. The reference site's private operations and internal software were outside the research.

## Editing and verification

- `settings.json` and `src/content.js` hold the initial public text. Published database values override corresponding defaults. `src/Site.jsx` contains the rest of the pages and privacy notice. `src/Contact.jsx` and `src/Portal.jsx` contain the two client paths and team workspace.
- `server.mjs` stores enquiries in SQLite. Set `DATA_DIR` to persistent storage outside the public directory. Set `PUBLIC_ORIGIN` to the canonical HTTPS origin at launch to enable the origin checks, secure cookies, canonical links and public sitemap.
- Run `npm test` to build and test. Install Python Playwright and Chromium for the browser checks. Run `python tests/public.py`, `python tests/portal.py`, `python tests/sales.py` and `python tests/reps.py` to exercise public pages, the client portal, owner sales workflow and individual rep accounts. The tests use disposable databases. Team email delivery is mocked. Run `npm run check:launch` in the target production environment before rollout.
- Fonts are self-hosted through Fontsource. The interface uses Lucide icons and the Xero and Shopify marks from Simple Icons. Relevant notices are under `licenses/`. Product names and marks belong to their owners.

## Artwork

`public/mark.svg` is the scalable F. The primary colours are orange #FF5617, ink #171814 and paper #F8F8F6. Headings and body text use Inter. Fine labels use IBM Plex Mono.

| Example | Blender 4.3 scene | Web render |
| --- | --- | --- |
| Delivery docket to draft invoice | visuals/scanner.blend | public/art/scanner.webp |
| Field service job sheet | visuals/clipboard.blend | public/art/clipboard.webp |
| Incoming order | visuals/inbox.blend | public/art/inbox.webp |
| Foldline monogram | visuals/emblem.blend | public/art/emblem.webp |

The website serves transparent WebP stills. The scenes include geometry, lighting and cameras. To rebuild with Blender 4.3 and DejaVu Sans on Debian, run these commands from a working copy. They replace the four production renders and the editable scenes.

```sh
blender -b -t 2 -P visuals/workshop.py -- 1440 42 scanner
blender -b -t 2 -P visuals/workshop.py -- 1200 32 clipboard inbox emblem
npm run build
```

The share image at `public/art/foldline-share.webp` is a 1200 × 630 capture of `visuals/share.html` with local fonts installed by npm. Recapture it if you change the brand or positioning and export in WebP. The earlier numbered artwork remains available for the dated strategy and launch reports.
