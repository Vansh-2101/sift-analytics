# Quash GTM Intelligence

## Decision

Start with fintech payment confirmation and lending workflows, then test whether travel booking and status checks give a second repeatable outbound motion. The shortlist scores public product fit. An account's actual QA needs, budget, purchase timing, owner and relationship with Quash require discovery.

Quash describes end-to-end testing across mobile, web and APIs. Its fintech page reports a reduction from seven hours to 55 minutes for RocketPay's collections regression and six hours to 30 minutes for Navadhan Capital's loan-flow regression. It also describes Yuna's language and persona coverage and Sunfox's ECG result validation. These are published vendor claims and informed the weighting. [Quash product](https://quashbugs.com/) · [Quash customer evidence](https://quashbugs.com/fintech) · [Real-device testing](https://quashbugs.com/devices)

## Research and ICP

The December 23, 2026 snapshot contains 29 potential prospects and six separately tracked public relationships. Product pages, developer-authored app listings and company publications support the public observations. The account profiles link claims to sources with review dates. Thirteen accounts have additional source-backed observations, and the first ten include dimension-level rationale. High confidence means a richer evidence record, or an explicit Quash publication for relationship evidence. Medium means a lighter review. Neither conveys likelihood to buy.

A published customer story or named logo is sufficient for exclusion. Quash also publishes Release Health Index pages using public app reviews. An app being covered there is evidence about the public product, without implying a commercial relationship. Prospect means no qualifying relationship was identified in the reviewed sources. Confirm account and parent-company coverage in CRM before acting. [Quash Release Health Index example](https://quashbugs.com/release-health/practo)

Workflow complexity and transaction criticality each contribute 25%, mobile dependency 20%, and device/state complexity and regression surface 15% each. The weighted sum of 0–5 ratings is divided by five for a 0–100 score. The dashboard exposes every rubric level. Ratings are analyst judgments tied to observable product signals. For example, ixigo's booking, PNR, waitlist and tracking flows support higher workflow and state ratings. The 80-point cut is an initial working threshold for a discovery batch. Ties sort by company name.

## Sift workflow

Run `npm run dev` and open `/?case=quash`. The case view serialises the data to CSV and opens it in Sift's existing DuckDB-Wasm worker. The dashboard executes SQL for ranking, portfolio counts and sector concentration. Expand the SQL below the dashboard to inspect it. Use **Explore in Sift** to load the same CSV into the usual Overview, Explore, Board and Report workflow. The downloadable CSV contains the scoring inputs and relationship statuses. Full claim records and their sources are in [the research dataset](../src/quash/accounts.ts).

## Findings and initial experiments

- The 16 accounts above the threshold include eight fintech accounts and four travel accounts. This concentration supports two small cohorts with distinct demos.
- Navi, Paytm and slice tie on the fit rubric. Use the first conversation to compare who owns the workflow, whether a sandbox is available and what test outcome would matter.
- CRED and KreditBee offer narrower first demonstrations. CRED documents merchant QR payments and card linking. KreditBee documents credit and KYC requirements. [CRED](https://cred.club/upi-on-credit) · [KreditBee](https://kb-docs.kreditbee.in/kreditbee/privacy/latest/KreditBee%20Privacy%20Policy%20English.pdf#page=16)
- A travel pilot could demonstrate one booking-to-status transition. ixigo publishes PNR and waitlist features that allow the demo to explain exactly which states it covers. [ixigo developer listing](https://play.google.com/store/apps/details?id=com.ixigo.train.ixitrain)
- Track qualified meetings, sandbox access and one-flow pilot completion. Use discovery to decide whether account segments and buyer roles deserve separate plays.

## Limits and AI

The sample is curated, geographically narrow and public-source only. Evidence coverage differs by account. Product breadth provides a useful observable signal but can favour larger suites. Analysts should revisit score assignments when more specific evidence is available. App listings and relationship visibility can change.

AI assisted research synthesis and implementation. The running dashboard uses deterministic SQL. Outreach drafts use a local template with one cited observation and a proposed test. The workflow does not generate names, QA pain, technologies, metrics, release cadence or claims about internal teams. Drafts require human review and have no send integration. Automated checks validate evidence structure, URLs, dates and relationship exclusions. Source meaning requires human review.

## What I would do next with internal Quash data

CRM conversion, historical outbound, ACV, sales cycle, win/loss reasons, product usage and sector or persona conversion are unavailable to this analysis. With access, first deduplicate by parent account and exclude active opportunities and customers. Join the public score with historical account-level outcomes, compare outcomes across cohorts and revise weights and thresholds against a held-out period. Use pilot activation and successful test runs to distinguish sales interest from product adoption.

## Preview deployment

Build with `npm run build`. Deploy `dist/` to a separate static HTTPS preview and share its `/?case=quash` URL. The case study and local outreach drafting work without server credentials. Keep the Sift production deployment and its default branch separate.
