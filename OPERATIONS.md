# Foldline operations and handover

This release includes local configuration and testable recovery tools. No GitHub organisation, repository, domain, account, mailbox, paid service or live deployment has been provisioned.

## What to buy first

Start with one small EU-hosted Linux instance, encrypted local disk, an offsite encrypted backup destination, a business domain and one monitored mailbox. One Node 24 process serves the whole website, CRM, editor and diary. Use the included SQLite database, an existing reverse proxy or Caddy, the included company catalogue and the built-in booking page. No paid CRM, scheduling, enrichment or language model API is required for these features. Avoid ephemeral disks, shared network filesystems and simultaneous app replicas on this database.

For planning only, allow €10–30 per month for a small host and backup storage, €5–15 per mailbox per month and €15–40 per year for the domain. These are unverified budget assumptions before VAT, labour, security tooling, identity provider and usage charges. Request current renewal prices, processing terms and region guarantees. Set billing alerts, review storage and CI minutes monthly and disable unused add-ons. Reassess the database and hosting design before multiple app instances, automatic failover or a contractual uptime commitment.

## Create the private repository

1. After business name clearance, create a company-controlled GitHub organisation. Set two accountable owners, require MFA, store recovery codes offline and assign no default repository access. Use separate personal accounts for employees and contractors. Restrict new repositories, external sharing, private forks, OAuth apps and deploy keys.
2. Create an empty **private** repository such as `foldline-platform` under that organisation. Leave initialisation off. Check the visibility and organisation name before pushing. Assign a technical owner, record a backup owner, and use short-lived credentials scoped to this repository. Do this from a clean unpacked release on a trusted workstation. Never copy a working data directory into Git.
3. Review both hidden and staged files. Verify that only blank credential templates and the approved public CRO data subset are staged. Exclude customer exports, enrolment evidence, production credentials, completed research notes and backups. If an actual secret has been staged, remove it before committing. Rotate any exposed secret.

```sh
git init -b main
git add .gitignore .github .dockerignore .env.example Dockerfile compose.yaml
git add package.json package-lock.json index.html settings.json *.mjs src public scripts sources tests licenses
git add *.md
git add Foldline-Pitch.pdf Foldline-Pitch.pptx Foldline-Field-Guide.pdf
git status --short
git diff --cached --stat
git diff --cached --check
```

Only after review and approval, set ORG to the verified owner and publish the reviewed files to the empty private repository.

```sh
git commit -m "Import reviewed Foldline application"
git remote add origin "git@github.com:${ORG:?Set the GitHub organisation}/foldline-platform.git"
git push -u origin main
```

4. Under **Settings → Actions**, restrict actions to the pinned GitHub actions in the supplied workflow. Use read-only default permissions, disable creating or approving PRs and keep production secrets out of CI. The workflow builds and tests on pull requests, checks npm advisories and validates Compose. A push to main also builds a local image. There is no deployment step. Review Dependabot update PRs weekly. Require green checks and a second reviewer on main, revoke stale approvals, and disallow branch deletion and force pushes. Confirm available private-repository protections for your plan. If unavailable, restrict push access to maintainers and record independent reviews before merging.
5. Give engineering contractors the smallest necessary scope, preferably a separate component repository where they only need one component. No production database, customer records, mail credentials, direct server shell, shared passwords or unrestricted deployment access. Review changes to CI, access controls, lead sources and data migrations separately. Remove accounts and keys immediately on departure and inspect recent access. Keep final production approval with an authorised operator.

## Host configuration

Use a fully patched host, restricted operator accounts with MFA and SSH keys, encrypted local disk and a firewall exposing only required public HTTP/S routes. Restrict SSH to an admin network. Docker daemon access effectively grants control over the workload and its credentials. Limit it accordingly.

1. Copy `.env.example` to a restricted file outside the repository, such as `/etc/foldline/runtime.env`. Grant only the deployment operator access, mode 0600. A managed secret store can supply these variables instead. Fill the exact canonical HTTPS origin and a randomly generated, unique admin password using a password manager. Keep `SEARCH_INDEXING=false` on staging. Set it to `true` only for the public launch and re-create the web service to apply the change. Read [Search](SEARCH.md) for crawler, domain and Search Console checks. Keep team mail alerts off initially. Keep shell tracing off. Never share expanded Compose output, environment dumps or screenshots of secrets.
2. The supplied Compose file binds only to host loopback on port 3000. Put one same-host TLS reverse proxy in front. Set TRUST_PROXY_HOPS to the actual trusted chain length. Replace untrusted forwarding headers at the first proxy. Restrict direct access. Preserve the Host, Origin and Authorization headers. Force HTTPS and redirect other hostnames. Disable caching of API calls and private pages. Omit query strings, tokens, cookies, personal data and body content from logs. Apply request size and rate limits. Activate HSTS after confirming certificates and rerouting work.
3. Point A and, only if supported, AAAA records at the hosting endpoint. Verify the origin and certificate from another network, renew automatically and monitor expiry. Require named MFA access at the gateway for both `/admin` and `/api/admin`, including subpaths and equivalent encoded paths. Restrict reps to `/admin/rep` and `/api/admin/rep/` endpoints within these areas. Let the owner reach the protected materials under `/api/admin/rep/materials/` as well. Test that the gateway cannot be bypassed and public booking and client routes remain accessible. Test a setup link after gateway sign-in to ensure redirects preserve its fragment.
4. Install Docker Engine and the Compose v2 plugin. From the checked-out release run the commands below. The helper is for a trusted Bash session. Do not copy real values into shell history.

```sh
foldline_compose() {
  docker compose --env-file /etc/foldline/runtime.env "$@"
}
foldline_compose config --quiet
foldline_compose build --pull
foldline_compose up -d --wait
foldline_compose ps
foldline_compose exec -T web node scripts/preflight.mjs
```

5. Enter verified company details under Website behind the access gateway and rerun preflight. Use the [launch checklist](LAUNCH.md). Verify /api/settings and /book externally, submit a test appointment with fictional details, test another slot, check client and team views and clean up synthetic records. Do not include production contact details in test output. Configure a service monitor for downtime, 5xx errors, disk usage, backup age and TLS expiry. A container marked unhealthy does not automatically restart solely from that status.
6. For mail, configure MX for replies, one SPF record covering authorised senders, DKIM and DMARC reporting on the business domain. Review alignment before enforcing a stricter DMARC policy. Follow [BACKEND.md](BACKEND.md) to enable optional staff notices after a provider review. Verify actual delivery with an approved test. Built-in notices are notifications to the team. They do not send marketing or client reminders. Keep a person responsible for the diary, cancellations and unanswered messages.
7. For fresh company data, run `node scripts/refresh-leads.mjs --bundle` outside the production container in a clean release workspace. Review provenance, counts, date and licence. Test and rebuild the image before rollout. If an operator has set a live DATA_DIR override, it takes precedence over bundled data. Follow LEAD-SOURCES.md. Keep opt-outs and duplicate controls intact. A company listing does not establish consent for contact.
8. Before each release take a verified backup and record the commit, previous image digest, config revision and rollback owner. Build the new image, check changes in staging with synthetic data, then roll out during a quiet period. Revert to the previous compatible image on failure. Review database migrations before switching versions. Never run two writers on one production volume or remove live volumes during an update.

## Backup and recovery

The dedicated snapshot volume is local and unencrypted by this script. It shares the host failure domain. Use the host scheduler to run the following under an authorised, monitored account every six hours and before updates. Send each verified snapshot promptly to independently controlled, encrypted offsite storage. Start with a proposed six-hour recovery point and four-hour recovery time, then measure these through drills. Review retention and restricted deletion policies before going live. Restrict access to all old copies. Monitor failures. The helper never prunes snapshots.

```sh
snapshot=$(foldline_compose exec -T web node scripts/backup.mjs create) &&
  foldline_compose exec -T web node scripts/backup.mjs verify "$snapshot"
```

The snapshot folder under BACKUP_DIR contains `foldline.sqlite` and `SHA256`. The online backup includes committed WAL data, enquiries, messages, published and draft articles, reservations, settings, sales records, rep password verifiers, setup link digests, assignments and activity. The external environment, generated password file, binary assets and catalogue override are separate. Store necessary secrets in a managed vault. The digest checks accidental damage. Protect against malicious replacement with authenticated encryption and separate storage credentials. Ensure the app has enough free space for snapshot creation and compaction.

For a monthly restore drill, use a unique new volume on an isolated recovery host, load the verified snapshot folder into the snapshots volume with owner uid 1000, directories mode 0700 and files 0600 in the container. Use the matching application version. Set snapshot to the verified folder name. If the snapshots volume already contains the copy, the following performs a dry operational drill without changing the existing database.

```sh
FOLDLINE_VOLUME="foldline-rehearsal-$(date -u +%Y%m%d%H%M%S)" \
  docker compose --env-file /etc/foldline/runtime.env run --rm --no-deps \
  -e TEAM_ALERTS=false web node scripts/backup.mjs restore "${snapshot:?Choose a verified snapshot folder}"
```

For native Node, set DATA_DIR and BACKUP_DIR explicitly. Run `node scripts/backup.mjs create`, then `node scripts/backup.mjs verify SNAPSHOT_ID`. Restore with `DATA_DIR=/new/empty/location node scripts/backup.mjs restore SNAPSHOT_ID`. The restore rejects occupied destinations and verifies checksum, integrity and foreign keys before publishing the new database.

For actual recovery, isolate and stop the old app first. Preserve its disk for reconciliation. Restore into a fresh volume, test offline, review sales suppression lists, erasures, link revocations, pending invitations and appointments made after the snapshot. Reconcile rep access and assignments against independent records. Disable departed users, repeat intervening resets and replace affected links. A stale snapshot can restore old passwords or revive revoked links. Reapply intervening changes before reopening access. Set FOLDLINE_VOLUME to the verified recovered volume, start behind maintenance access controls and rerun smoke checks before accepting requests. Record elapsed recovery time, last verified transaction and sign-off.

## Sales access review

Follow [the Team procedure](BACKEND.md) for each person. Review active and pending accounts, assignments, last sign-ins and gateway logs against contracts at least monthly and at every departure. A sales role alone requires no repository, deployment, mailbox or owner credentials. Keep a restricted external record of approvals, changes and revocations. The owner sales API shows the latest 50 recorded account actions. Deleting the account removes its activity. The activity feed cannot establish who viewed a record or downloaded a file.

## Staffing and data boundaries

Use the proposed Irish advisor for qualified discovery and review under an agreed scope and confidentiality terms. Verify backgrounds, conflicts and rights to use names before marketing. No claimed affiliation with employers. Obtain written IP assignment, client-approved subcontractor terms, device controls and secure deletion commitments for freelance work. Use fictitious records and separate development credentials. Before allowing access from India to any personal data, have an Irish data-protection adviser review roles, Article 28 arrangements, customer approvals, the relevant international transfer mechanism, assessment and supplementary safeguards. EU hosting alone does not resolve remote access concerns. Keep sensitive operations with approved staff until these controls are in place.
