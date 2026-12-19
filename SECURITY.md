# Foldline security and acceptance record

**19 December 2026 · Private release candidate**

The team tested a local build with disposable customer data. Live hosting, real message delivery, external identity controls and an independent penetration test remain outside this assessment. The buyer research used published evidence. A person still needs to observe real users completing the acceptance tasks.

## Results

| Check | Result | Record in release ZIP |
| --- | --- | --- |
| Node application tests | 81 passed, none skipped | [Test log](evidence/brand/node.txt) |
| Public site in Chromium | 199 of 199 passed at five widths | [Cases](evidence/brand/public.json) |
| Admin and client portal | Passed booking, recovery, publishing and access journeys | [Portal](evidence/brand/portal.txt) |
| Sales journey | Passed discovery, restrictions, booking, cancellation, rebooking and ARR transitions | [Sales](evidence/brand/browser.txt) |
| npm advisories | No known vulnerabilities reported across 50 dependency records at check time | [Audit](evidence/brand/npm-audit.json) |
| Offline checks | Lockfile sources, integrity metadata, credential patterns and browser asset boundaries passed | [Scan](evidence/brand/security.txt) |
| Production image | Docker build and Compose validation passed. Tested as UID 1000 with a read-only root, no capabilities, no external network and fresh temporary storage | [Container](evidence/brand/container.txt) |

The image served the managed offer, rejected unauthenticated sales reads, then returned the 7,840-company catalogue after sign-in. A SQLite snapshot passed checksum, database and foreign key checks and restored into a separate empty directory. This exercise used disposable data. Verify recovery from an encrypted offsite copy on the final host as well.

The test suite checks session and origin controls, duplicate bookings, stale edits, private invitation expiry and replay, contact restrictions and account deletion. The static scan compares public assets against the company names and private markers. Pattern checks can miss secrets, especially inside binary files. The dependency audit covers published npm advisories at a point in time. Run an OS and image vulnerability scan on the actual deployment and review any findings.

## Search and experience claims

The production-mode tests used a disposable HTTPS origin. They exercised canonical links and unique titles and descriptions across 20 URLs, structured data, RSS, sitemap, primary images, current prices, staging exclusions, admin and client boundaries, and removal of the engineering experience fields. The public journeys checked which demo each illustration opens. The admin journey published a synthetic project lead and removed a workplace in a temporary database. The test did not verify anyone’s employment history or obtain endorsement or consent. Complete [the search and claims checklist](SEARCH.md) on your final domain.

## Before accepting live data

1. Read [Operations](OPERATIONS.md) and [Launch](LAUNCH.md). Use a new secret, a dedicated HTTPS origin and persistent private storage. Set the legal name, address, email and phone. Run `npm run check:launch` against the real configuration. The preview intentionally fails the production check.
2. There is one application admin credential. Before team access, enforce named accounts and MFA at an identity gateway on both `/admin` and `/api/admin`, including all subpaths. Block direct origin access. Keep the application secret off contractors' devices. Assess whether individual application permissions and an attributable activity log are needed before onboarding additional operators.
3. Review [Sales privacy](SALES-PRIVACY.md), corporate details, processing notices, permissions, suppression, retention and any overseas support access with an Irish adviser. Use synthetic data for engineering. Restrict access to the register subset and exports. A company record gives no permission to contact someone.
4. Configure and test proxy headers, rate limits, secure cookies, certificate renewal, monitoring, restore procedures and incident contacts. Check invitation links on your actual domain. Keep team alerts disabled until the sender and recipient have been verified.
5. On each release run `npm ci --ignore-scripts`, `npm test`, `npm run security` and `npm audit`. With Python Playwright and Chromium installed run `python tests/public.py`, `python tests/portal.py` and `python tests/sales.py`. Review the results before deployment. Report concerns privately to the designated company security owner. Never include a password, token, private link or customer export in a public issue.
