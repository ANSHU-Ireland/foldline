# Irish company research for Foldline

## What the Sales tab generates

The directory is a shortlist of Irish private limited companies for research. The company number, name, declared industry, county and filing dates help a salesperson prioritise where to ask for a relevant introduction. An account begins in Research with no contact permission. Neither the registration nor the score establishes spending power, staffing, a need for software, permission to make contact or interest in a meeting.

**Source.** [Companies Registration Office, Company Records](https://opendata.cro.ie/dataset/companies), resource `3fef41bc-b8f4-4b10-8434-ce51c29b1bba`. Contains Irish Public Sector Data licensed under a [Creative Commons Attribution 4.0 International (CC BY 4.0) licence](https://creativecommons.org/licenses/by/4.0/). Foldline filters, standardises, groups and ranks the records. The CRO does not endorse Foldline. Retain the source, credit, licence, snapshot date and description of changes if sharing derived data.

The **18 December 2026** snapshot contains **7,840 companies** selected from **832,033 CRO records**. This list spans multiple company sizes. It is separate from the CSO market sizing in the sales strategy. The importer verified the full source archive before filtering.

The bundled snapshot works offline without an API key, purchased list, enrichment service or paid language model. The register changes daily. A company’s filing dates may lag operations by months. The archived data describes a point in time. A live lookup can give a different result.

## How to qualify a business

1. Choose a county, sector and batch size under **Sales**. One batch contains up to 100 accounts. Repeat requests skip existing records. A weekly rule can add new research candidates from the latest installed snapshot. This local batch process is separate from refreshing the source on the server.
2. Check the source link and company number. The live CRO link requests a small selection of company fields as JSON. For a human-readable search, use [CORE](https://core.cro.ie/). Confirm current status, trading activity, registered office versus operating site and whether an existing customer trades under another company name. A missing or ambiguous record needs review.
3. Identify the work worth investigating. For transport, ask how short deliveries reach accounts. For a wholesaler, ask how a vague pack size is resolved before dispatch. For a producer, ask how orders, batches and delivery dockets are reconciled. Record the hypothesis separately from facts.
4. Seek introductions through the advisor, trade groups or an existing relationship. Record a specific request, contact route and date before moving to an agreed call. Keep permission evidence and objections current. Never infer a person’s phone number or email address from the register. Follow [SALES-PRIVACY.md](SALES-PRIVACY.md).

## Eligibility and ranking

The importer selects CRO status 1151 (Normal), type 1153 (private company limited by shares), no dissolution date, a valid company number, and a legal name ending in LIMITED or TEORANTA. Companies must be registered for at least 36 months, show a last annual return date within 18 months and have an accounts date within 24 months of the snapshot. It needs a county match in the location part of the registered address. It discards full addresses and Eircodes.

The primary industry field is NACE Rev. 2. A historical principal object code is used only when NACE is blank. The groups are a prospecting convention and imperfect descriptions of the work done today.

| Group | NACE Rev. 2 | Historical object | Focus |
| --- | --- | --- | --- |
| Logistics | 4941, 5210, 5224, 5229, 5320 | 60.24, 63.11, 63.12, 63.40, 64.12 | Road freight, warehousing, handling, transport support, couriers |
| Wholesale | 4620–4699 | 51.20–51.99 | Physical goods wholesalers outside the agents group |
| Food production | 1000–1099 and 1100–1109 | 15.00–15.99 | Food and drink manufacturing |

Every eligible account starts at 50 points. Add 20 for a sector term in the company name, 10 for eight or more years registered, 10 for an annual return date within a year and 10 for accounts within 18 months. Ties use a stable CRO key. The score is a transparent research priority, with no implied probability of conversion. Test it against actual qualified calls and deals. The naming rule can favour English names and miss specialist firms. Sampling lower scores can reveal gaps.

The output has seven derived or selected columns. These are CRO number, legal corporate name, registered office county, industry code, registration date, annual return date and accounts date. A legal name may include a surname. No personal profiles, sole-trader lists, director fields, private addresses or individual contact details are added. Use access controls and review any personal data under your privacy policy.

## Refreshing the source

Run Node.js 24 as the service account in the release directory. Use the same `DATA_DIR` as the application, on a private, persistent volume. The commands below are alternatives.

| Purpose | Command |
| --- | --- |
| Replace the operational shortlist | `npm run leads:refresh` |
| Process a recently downloaded official ZIP locally | `node scripts/refresh-leads.mjs --file /private/path/companies.csv.zip` |
| Update the source snapshot for a new build | `node scripts/refresh-leads.mjs --bundle` |
| Run the isolated directory checks | `node --test tests/lead-source.test.mjs` |

For automatic updates, schedule the first command weekly on the host. An example cron entry for Monday at 05:30 in the host’s configured timezone is below. Adapt executable locations, time and paths to the deployment. Ensure the job and server can access the same directory. With a read-only or offline production container, prepare the bundle in the release workspace and redeploy instead.

```cron
30 5 * * 1 cd /srv/foldline && DATA_DIR=/srv/foldline-data /usr/bin/node scripts/refresh-leads.mjs
```

The importer uses HTTPS with a fixed CRO resource and approved storage redirect. It checks size limits, the ZIP entry name, checksum, CSV headers, record counts and date. It rejects archives aged 31 days or more. A new snapshot is renamed into place only after validation. The app reads `DATA_DIR/cro-companies.json` first, then the bundled `sources/companies.json` when no override exists. Changes take effect on the next directory read. A broken or corrupt override needs operator attention. Review the date and counts after every refresh. Keep the final company data file outside the public directory and host logs free of signed download URLs.

Operational refresh does not edit existing sales records. Before acting on an older account, check its current CRO record, review mergers, corrections and objections, and remove unnecessary data. A refreshed file cannot clear a block or grant permission. The script does not read the CRM or send messages. Hosting, egress, storage and staff time remain real costs.

## Audit trail

`sources/companies.json` includes the source URL, licence, attribution, CRO resource ID, snapshot date from the ZIP entry, total source records and SHA-256 of the source archive. The register file itself is excluded from the application package. The browser only needs selected candidates and catalogue metadata. Keep raw download access restricted and remove working copies under your data-handling procedure after verification. A checksum records which copy was processed. Verify the provider and retrieval route independently.
