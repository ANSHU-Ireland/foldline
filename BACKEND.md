# Operating Foldline

## Sales and diary workflow

Use `/admin/sales` after signing in. The shared team session protects GET and POST on `/api/admin/sales`. GET supplies the account list, suggestions, directory filters, batch rule and available slots. POST validates actions on the server. After a conflicting change, refresh and check the new version before saving again.

1. Choose a county, industry and batch of 1–100. **Generate leads** creates research accounts. Check the underlying filing and company fit. The weekly rule checks at startup and hourly, running a due batch once and moving the next run seven days ahead. Schedule the separate host command `npm run leads:refresh` for current filings. See [Lead sources](LEAD-SOURCES.md).
2. Enter a referral or connect a website enquiry to an account. Check contact restrictions and document the permission and its source. Use the permission and objection guidance in [Sales privacy](SALES-PRIVACY.md). The server enforces restrictions. Operators assess the evidence and lawful purpose.
3. Copy a private invitation only for the agreed recipient. The app stores a hash and expiry. The link is valid once for 14 days and booking requires the invited email. For a linked enquiry agree a time with the person and use the assisted booking control. Availability comes from the Foldline diary. Self-service changes update the linked account. There is no automatic sales email, calendar sync or client reminder service.
4. Capture the buyer’s own costs, objections, next action, proposal and decision. Reconcile active monthly service fees with signed contracts. Exclude one-off work, unsigned proposals and ended contracts from active ARR. The dashboard does not collect payments or verify invoices.
5. Closing a sale or ending service leaves any separate appointment in place. Check the diary. Removing a sales record preserves its inbox enquiry. Deleting a linked enquiry also deletes its associated sales account and removes its contribution from reporting. Suppression hashes can remain. Review the retention policy and take a protected backup before authorised bulk changes.

For deployment, follow [Operations](OPERATIONS.md). Run `npm run security` after a build and `npm run check:launch` in the configured production environment. Keep real credentials outside the checkout. See [Security](SECURITY.md) for current results and remaining controls.

## Run the site

Use Node.js 24 and a persistent local filesystem. From the project folder run `npm ci`, `npm run build`, then `npm start`. This serves the website, portal and API together on port 3000. The backend uses Node's built-in SQLite support. A warning about this experimental Node module is expected. Run `npm test` to exercise the API on temporary loopback ports and databases.

Open `/admin`. If you did not set `ADMIN_PASSWORD`, the first start writes a randomly generated password to `data/admin-password.txt`. Read it privately on the host. Store the password in a password manager and keep this file out of source control, archives and public folders. The server reads it again on restart when no environment password is set.

## Team workflow

1. Open the website settings in `/admin`. Add the legal entity, company registration number, VAT number if applicable, postal address, email and phone. Confirm the headline, service description and fees. Enter prices as whole euros. Check the public site after saving.
2. Block company days off before accepting bookings. The calendar automatically skips [Irish public holidays](https://www.workplacerelations.ie/en/what_you_should_know/public-holidays/) on their statutory dates. Check holiday rules annually and block any additional closures such as Good Friday, substitute days after weekend holidays, or an extended Christmas break. Times use Europe/Dublin and account for summer time. The calendar offers 30-minute slots starting 09:00 through 12:30 and 14:00 through 16:30 on weekdays over the next 21 calendar days, beginning tomorrow. Each time holds one appointment. Days off prevent new bookings. Existing bookings remain until moved or removed. Closing a lead leaves its appointment intact.
3. Check Enquiries and Schedule routinely. Confirm the call method with your client, then contact them at the booked time. A downloaded calendar file contains the event title and time without personal details. It is a point-in-time copy. Confirm rescheduling directly and update any imported events. Clients receive no automatic emails, texts, meeting links or reminders. Clients with a phone number on file may use the private link to change or cancel their upcoming call. Their change appears in the conversation. To arrange a new time after cancellation or to change a call booked without a phone number, use the conversation and team schedule.
4. Assign an owner and follow-up date. Send private messages through the conversation. Clients see their appointment and conversation, and can retrieve their status through the API. Only the team sees internal notes, owners and follow-up dates.
5. Ask each client to keep the unique link shown after submission. Anyone who has it can access and write to that one conversation and manage an upcoming call. The credential is a 256-bit value in the URL fragment. The client sends it as a bearer token. Only a digest is stored. Links remain valid until replaced or deleted. If a link is lost or compromised, verify the client independently, replace the link under Access and deliver it securely. The old link stops working immediately.
6. Periodically review older records and act on deletion requests. Deleting an enquiry removes it, its messages, notes and its booking from the live database. No retention timer runs. Follow your retention policy for backups and exports too. Avoid collecting sensitive information in a general enquiry form.

## Hosting and security

Set environment values through your hosting provider or process manager. Node does not automatically load a local file here.

| Variable | Use |
| --- | --- |
| `HOST`, `PORT` | Defaults are `0.0.0.0` and `3000`. Use `127.0.0.1` behind a reverse proxy on the same host. |
| `DATA_DIR` | Defaults to `data/` beside the server. In production point to an access-restricted, persistent directory outside the web root and deployment bundle. |
| `ADMIN_PASSWORD` | Overrides the local password file. Set a unique random secret of 12–256 characters in a secrets manager and restart to rotate it. If switching from the generated file, retire that password file securely so the old credentials cannot be reused by unsetting the variable. |
| `PUBLIC_ORIGIN` | Set the exact canonical HTTPS origin on launch, including a non-default port if used. This enables an explicit origin check on writes, secure cookies and protection against framing. Redirect other hostnames at the reverse proxy. |
| `TRUST_PROXY_HOPS` | Defaults to 0. Set the number of trusted forwarding proxies only if direct access to the app is blocked and proxies control the forwarding headers. For example, use 1 with one trusted proxy appending the actual client address to X-Forwarded-For. |

Use one server process per database. Use HTTPS at the edge, pass the Host, Origin and Authorization headers through, and avoid logging credentials, Idempotency-Key headers, request bodies and contact details. Enable abuse controls at the proxy. The in-memory limits allow 10 consecutive unsuccessful sign-ins per 15 minutes per IP, 20 enquiry attempts per hour per IP and 60 message attempts and 12 appointment changes per hour per client conversation. When a proxy hides all visitors behind one IP, they share the IP limits unless trusted forwarding is configured.

The initial release has one team credential. Admin sessions end after 12 hours, logout or a server restart. Restrict access to authorised operators. Consider an identity-aware proxy with individual accounts, MFA and audit logs before expanding the team. A shared login cannot attribute changes to a specific person. Admins see the entire inbox, so agree who handles each enquiry to avoid overwriting simultaneous edits.

Serve the built site through `server.mjs`. Keep source, data and development servers private. The SQLite database includes contact information, message text, consent timestamps and notes in plain text. Use encrypted storage, appropriate hosting and processor agreements, and restricted encrypted backups. Use SQLite's online backup API for live snapshots, or shut down the app cleanly before taking a consistent copy of the database and any WAL files. Test restores in an isolated environment. A restored snapshot may restore old credentials for client conversations, so review deletions and token rotations before reopening access.

The default website copy and pricing live in `settings.json` and `src/content.js`. Values saved in the Admin interface take priority and survive code updates. The database uses `foldline.sqlite` in the data directory. Confirm a privacy notice, lawful basis, retention and deletion process before collecting real enquiries.

## Optional team email alerts

Alerts are off by default. When enabled in production, each new web enquiry, booking, client message, client reschedule or client cancellation triggers a single request to [Resend](https://resend.com/docs/api-reference/emails/send-email) for delivery to one team mailbox. The subject identifies the event type. The text contains the numeric enquiry reference and your `/admin` URL. The provider also receives your configured sender and team mailbox. Client names, contact details, appointment times, message text, notes and private conversation links stay out of the email. Team replies and staff schedule edits do not send alerts.

1. Review the provider's data processing terms, sending limits and costs. Verify your sending domain in Resend and create a sending-only API key restricted to that domain.
2. Set `PUBLIC_ORIGIN` to the canonical HTTPS origin without a path, query, credentials or fragment. Set `ALERT_FROM` to a verified sender and `ALERT_TO` to your monitored team inbox. Both accept one bare email address each. Store `RESEND_API_KEY` as a server secret. These values are independent of the public email field in Website.
3. Set `NODE_ENV=production` and `TEAM_ALERTS=true` on your production server only. Restart with `npm start`. Leave `TEAM_ALERTS` unset for preview and development. The test suite mocks the provider.
4. After enabling delivery, verify receipt using an approved test enquiry. To disable alerts, unset `TEAM_ALERTS` and restart the service.

The app commits records before attempting delivery. A six-second timeout and generic warnings protect request handling and avoid logging credentials or provider response text. The server does not queue or retry alerts. An outage, rate limit or server restart can lose a notification. An accepted API request does not guarantee delivery. Check the admin inbox even when no alerts arrive.

## Enquiry retries

The public form sends a random UUID v4 in the `Idempotency-Key` header. It keeps this key in memory for retries with the same details. The server saves one receipt per key for a 24-hour retry window. Retrying the identical request with the same key can recover the same private link after a lost response, including after a server restart. A changed submission, appointment change, link replacement or deletion blocks reuse of that receipt. The database stores a key digest, random salt, expiry and enquiry reference for the retry. A deletion clears the reference immediately. The next keyed submission removes expired receipts. Unkeyed API requests create a new enquiry each time. A page reload or edited form uses a new key.

## API quick reference

All responses use JSON. POST and PATCH take JSON objects with `Content-Type: application/json`. Errors include an `error` string. Timestamps are ISO 8601 UTC strings. Blocked dates are local YYYY-MM-DD values.

| Endpoint | Purpose |
| --- | --- |
| GET `/api/settings` | Read the published copy, prices and business details. |
| GET `/api/slots` | Read `slots` with bookable start times. |
| POST `/api/enquiries` | Supply `name`, `email`, `message`, `consent: true`, a `phone` for bookings and optionally `company`, `service`, `budget` and `slot`. HTTP 201 returns `id`, `token` and `slot`. Refresh times on HTTP 409. |
| PATCH `/api/client/appointment` | Bearer token, `currentSlot` as shown to the client and a new `slot`, or null for cancellation. Only future phone appointments can change. Refresh on HTTP 409. |
| GET `/api/client` | Read one client thread with `Authorization: Bearer TOKEN`. |
| POST `/api/client/messages` | Send a message using `body` and the same bearer token. |
| POST `/api/admin/login`, `/api/admin/logout` | Send `password` on login or an empty object on logout. Use the resulting HttpOnly cookie for team requests. |
| GET `/api/admin/enquiries` | Read the inbox with contact details, private notes and messages. |
| PATCH or DELETE `/api/admin/enquiries/:id` | Set `notes`, `status`, `owner`, `followUp` (YYYY-MM-DD or empty) or `slot`. Use a null slot to release it. Include `currentSlot` from the last read to reject stale edits. DELETE removes the entire thread. |
| POST `/api/admin/enquiries/:id/messages` | Send a team reply using `body`. |
| POST `/api/admin/enquiries/:id/token` | Send an empty object to revoke access and issue a new client token. |
| PATCH `/api/admin/settings` | Change one or more published settings as strings. |
| GET or PATCH `/api/admin/availability` | Read or replace the `blockedDates` array with dates between today and 365 days ahead. |
| GET `/api/admin/blog` | Read editable articles and revision numbers, including drafts and publication flags. |
| POST `/api/admin/blog` | Send `action` as save, publish or unpublish, the full `article` and its current numeric `revision`. Use 0 for a new article. A stale revision or duplicate address gives HTTP 409. |

## Publishing the blog

In **Blog**, choose **New article** or open an existing entry. Check the address before the first save. It stays fixed to protect existing links. Use **Save draft** for unfinished text, then **Preview**. Publication requires a date no later than today in Ireland, a summary, category, sections, key takeaway and at least one named HTTPS source. Verify the sources yourself. There is no automatic news import or fact-checking.

**Publish** replaces the public copy immediately. The latest three appear on the homepage. The public list, article, RSS feed at `/feed.xml` and production sitemap use the published snapshot. **Unpublish** takes it off the site while preserving the draft. It cannot withdraw copies already saved, shared or read by a feed reader. A concurrent change is rejected. Copy any unsaved writing before reloading. The database keeps the latest draft and public copy. Take backups to retain older versions. Restarting the process preserves team edits and unpublishing decisions.

## Running acceptance checks

Run `NO_COLOR=1 npm test > evidence/node.txt 2>&1` from the root and check the exit status. Install Python Playwright and Chromium for the browser checks. Run `python tests/public.py` and `python tests/portal.py > evidence/portal.txt`. The suites use isolated databases and generated credentials. Inspect the results before distributing a report. A current set of checks covers HTTP access controls, shared booking conflicts, public holidays and daylight saving, retries, publication, alerts, the estimate and end-to-end customer and team actions.

The shipped workbook contains the original test results and blank human test sheets. Keep completed field notes separately. Running `python scripts/uat-workbook.py` with openpyxl may overwrite that workbook. For the actual hosting environment use `npm run check:launch` and complete the operational and legal checks in [LAUNCH.md](LAUNCH.md).
