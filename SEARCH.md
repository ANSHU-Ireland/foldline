# Finding Foldline in Ireland

**Launch checklist · Official guidance checked 19 December 2026**

Aim for enquiries from Irish firms with work Foldline can deliver. Track Google visibility and ChatGPT citations separately. Neither service guarantees inclusion or position. The private preview provides no evidence of a live ranking.

## Before opening the site to search

1. **Verify the claims.** Confirm the legal name, address, registration, monitored contacts and fees under **Admin → Website**. Check the public pages against the actual offer. For each person mentioned, confirm their role, dates, permission to cite experience and availability to deliver work. Distinguish current employees, former employees and independent contributors. Remove unsupported claims. A person's experience gives no right to present their employer as a client, investor or endorser. Keep approvals private.
2. **Choose one address.** Follow [Operations](OPERATIONS.md) and [Launch](LAUNCH.md). Redirect alternate hosts and HTTP permanently to the chosen HTTPS host, preserving public paths. Restrict staging access and keep `SEARCH_INDEXING=false` there. For the live site only, set `NODE_ENV=production`, `PUBLIC_ORIGIN` to the exact HTTPS origin without a path and `SEARCH_INDEXING=true` in the host environment. Restart or recreate the app. Run `npm run check:launch` and complete the external checks below. Keep authentication on the admin and portal regardless of crawler rules.
3. **Test as a visitor.** Check `/`, one service, `/managed`, `/about` and a published article from outside the hosting network. Each should return HTTP 200, with readable text in the page source, one canonical link to the live address and no `noindex` header or tag. Check the share image on mobile. Compare prices, dates and business details with the structured data. Run the [Rich Results Test](https://search.google.com/test/rich-results) on an article and check other vocabulary with the [Schema.org validator](https://validator.schema.org/). A valid type may have no special Google display.
4. **Check discovery.** Read the actual `/robots.txt` and `/sitemap.xml` through the public host. Confirm Googlebot and OAI-SearchBot can access public pages, styles and images without challenges. Check the sitemap for live URLs, published posts and the absence of private records, drafts and booking parameters. Test a made-up path for a real 404. Verify `/feed.xml` after publication. If the firewall blocks bots, check [OpenAI's current search crawler IP list](https://openai.com/searchbot.json) and limit any exception to public content. Never grant privileged access based on a user-agent string.
5. **Register with Google.** In [Search Console](https://search.google.com/search-console), add a Domain property using a company-controlled account and [verify it via DNS](https://support.google.com/webmasters/answer/9008080?hl=en). Retain the verification record. Submit `/sitemap.xml` once under Sitemaps. Use URL Inspection to test the live homepage, a service and a post. Request indexing for key new pages and review exclusions and Google's selected canonical once crawled.

## First 90 days

| When | Who | Action and evidence |
| --- | --- | --- |
| Days 1–30 | Site owner | Record indexed pages and errors. In Search Console, filter to Ireland and separate branded searches from other queries. Record impressions, clicks, click-through rate and average position for each priority page. Keep a baseline even if it is zero. |
| Days 31–60 | Adviser and engineer | Review the questions buyers actually asked. Publish one worked example with the input, exception, human approval and cost assumptions. Link it to the relevant service and demo. Credit the reviewer with permission. Label sample data and report limitations. |
| Days 61–90 | Founder | Compare the latest complete 28 days with the previous 28. Look for useful queries with impressions but few visits. Improve one title or opening answer at a time and record the date. Seek a genuine reference or an independently published partner example with permission. Repeat monthly. |

Use the following as test questions. Their search volumes are unknown.

| Buyer question | Page to inspect |
| --- | --- |
| Who can automate invoice admin for an Irish distributor? | `/industries/logistics` |
| How much does workflow automation cost in Ireland? | `/services/workflow-automation` |
| Can AI flag a short delivery before we send an invoice? | `/blog/ai-delivery-dockets` |
| What does ongoing automation support cost for an Irish SME? | `/managed` |

Once a month, use ChatGPT with web search in fresh conversations. Record the date, exact question, region, sources linked and whether any Foldline details were accurate. Treat this as a small sample. A mention, a linked citation, a visit and an enquiry are different observations.

During discovery calls, ask “How did you hear about us?” if appropriate. Tally voluntary answers, qualified calls, proposals and paid projects by source. Keep unknowns separate. Search Console works without adding tracking scripts to the site. Before using analytics cookies, obtain consent and update the privacy information under [Irish DPC guidance](https://www.dataprotection.ie/en/faqs/cookies). Keep client links, form contents, personal details and private paths out of analytics. Avoid estimating conversion rates without a reliable denominator.

## Why these checks matter

- Google explains [search basics](https://developers.google.com/search/docs/fundamentals/seo-starter-guide), [sitemap submission](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) and [Search Console](https://developers.google.com/search/docs/monitor-debug/search-console-start). Submission helps discovery. Google decides what to index.
- Google's [generative AI guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) favours useful, original evidence and accessible pages. No special AI file is required. [Structured data](https://developers.google.com/search/docs/appearance/structured-data/sd-policies) should reflect what visitors can see.
- OpenAI describes [ChatGPT search eligibility](https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt) and [crawler controls](https://developers.openai.com/api/docs/bots). OAI-SearchBot handles search discovery. GPTBot controls potential training use separately. ChatGPT-User handles user-initiated visits. Allow about 24 hours for OpenAI to recognise changes to crawler rules.
