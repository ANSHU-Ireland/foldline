# Deploying Foldline on Render

The full app runs on Node 24 with a single writable SQLite database. The private Sites review is a separate, read-only copy. Keep the GitHub project private. Never upload data/, .env, snapshots, admin credentials or the local node_modules symlink.

1. Connect the private repository to Render and select New → Blueprint. Inspect the monthly charge before accepting. The blueprint proposes a single paid web service in Frankfurt with a 1 GB disk at /var/data. Do not scale horizontally. The startup check refuses a missing persistent mount. Automated deployments are off.
2. Keep SEARCH_INDEXING=false. Render generates ADMIN_PASSWORD and provides RENDER_EXTERNAL_URL. Store the generated password in a password manager. Sign in at /admin and complete the legal identity, contact details, prices, hours and availability. Treat the staging address as internet-accessible. Use synthetic data for verification. Check the proxy chain and rate limits.
3. Create a test enquiry and booking, restart the instance and check that both survived. Confirm the admin, client thread, calendar and rep permissions. Configure alerts or assign inbox cover. Check the privacy notice and approve any published claims before inviting customers.
4. Run npm run backup in the service shell. Snapshots on the same disk do not protect against disk loss. Schedule encrypted off-host copies and test recovery on a separate volume. Monitor free space.
5. Add the purchased hostname to Render, copy its exact DNS records and wait for TLS. Set PUBLIC_ORIGIN to the verified https origin without a trailing slash. Check the canonical redirects and disable the provider subdomain when ready. Verify contact and booking submissions on the final origin. Enable SEARCH_INDEXING only at launch, run npm run check:launch and complete LAUNCH.md. Submit /sitemap.xml to search engines.

To rebuild the static review separately, run npm run build followed by node scripts/review.mjs <empty-directory> <review-https-origin>. It contains only the public UI, seed articles and interactive demos. Requests for contact or bookings show a review notice. The review does not share state with the application.
