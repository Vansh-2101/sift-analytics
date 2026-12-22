# Verification

## Phase C assistant checks

- The offline journey reloads the cached app with browser networking disabled, observes a partial reply, checks the inline chart, groups the previous result by product, searches the conversation, and verifies the pinned result on Board.
- The action journey verifies that a filter or cleaning operation waits for confirmation. It checks cancellation, deduplication, undo, and refusal of a preview after the workspace changes.
- The formula journey computes profit, queries the new field, adds findings to the dashboard, and verifies that undo removes the field from the DuckDB schema.
- Question-planner cases cover ranked results, numeric operators, exact text filters, calendar months, follow-ups, a month-over-month change, and clear refusals. The 40 independently calculated answers remain in the regression suite.
- The phone journey stops a partial reply and follows a filtered calculation into a chart. The provider test intercepts the optional AI call and verifies that it excludes prompts, names, SQL, observation values, and the key from the request body.

The browser streams local prose after the query. A live provider response is unverified. Conversation search covers the current file in the open tab. Pinned answers survive reload through the existing board store.

In the Phase C regression run, Retail sales showed its first metric in 1.74 s and the full scorecard in 2.61 s. The narrow one-million-row CSV used 396 ms to parse, 24.50 s to profile, and 30.54 s for the full worker pipeline. The longest observed page timer gap on that run was 33 ms. These are individual local browser runs.

## CSV performance

Measured in Microsoft Edge against the local Vite preview build. The fixtures contain a date, a numeric measure, and a category. The worker timer excludes fixture creation, engine initialization, and chart rendering. Profile time includes the executive metric queries, column checks and duplicate scan. Total includes finding generation. All requested rows were loaded in each run.

| Input rows | Parse | Profile | Total worker time | Longest page timer gap |
|---:|---:|---:|---:|---:|
| 10,000 | 129 ms | 413 ms | 666 ms | 56 ms |
| 100,000 | 90 ms | 1,949 ms | 2,485 ms | 26 ms |
| 1,000,000 | 317 ms | 19,425 ms | 23,744 ms | 27 ms |

The heartbeat ran from the page at a requested 25 ms interval while the worker handled the file. This is an observed timer delay on the test machine. It does not include fixture creation or measure every device and workload. Wide workbooks and high-cardinality datasets can take longer.

The Phase B cold Retail sales run showed a first real metric in **1.28 s** and the full executive summary in **2.09 s**. An earlier Phase A pass took 3.22 s to first metric. Consolidating the monthly queries and deferring the workbook parser reduced initial CSV work.

## Assistant evaluation

**40 of 40** numeric answers matched independently calculated results. Thirty questions use Retail sales. Ten more cover headcount, tenure and attrition on People analytics, ratings and response counts on Customer feedback, and credit and debit totals on Bank statement. There were no failures in the upgrade evaluation. The earlier baseline had a plural matching issue on “How many unique regions are there?”, which was already fixed before this upgrade.

The separate grouped-result test checks that the assistant produces a real SQL result and declines a subset question it cannot interpret. The mocked AI test inspects the request and confirms that the key disappears after reload. This evaluation does not estimate accuracy on arbitrary chat prompts or a live provider.

## Browser and interface

The Phase B production build succeeded and its Microsoft Edge suite passed **19 of 19** tests, including the full visual sweep.

The upgrade suite covers preserved CSV and XLSX ingestion, sheet switching and error recovery, the offline reload, Board persistence and HTML download, dataset identification, planner choices with planted patterns and noise, SQL isolation, pivots and ordered funnels. New journeys cover the executive summary and data-health disclosure, traceable metrics and metric sparklines, clicking a mark, scope breadcrumbs and drill-up, scope restoration after a rejected edit, comparison, brush zoom, the chart builder, and the four enhanced evidence views.

[The baseline audit](../AUDIT.md) follows the 13-test baseline pass with all samples and fixtures opened. The [before and after sets](../CHANGELOG.md) cover the start, Overview, Insights, Explore, Clean, Board, Report and the assistant at 1,440 px, 1,024 px and 390 px. Phase B also captures the custom chart, correlation matrix, and [dark desktop overview](screenshots/phase-b/1440-dark.png). The visual review revealed absent sparkline drawing, crowded horizontal axis labels, and a tall phone scorecard. Those were addressed before the final capture.

## Lighthouse

Chrome Lighthouse 12.8.2 measured **100 performance** and **100 accessibility** on the final static landing screen using the simulated mobile configuration. Largest Contentful Paint was 1.4 s, Total Blocking Time was 50 ms, and Cumulative Layout Shift was 0. The Phase A landing scored 90 performance and 100 accessibility. Chart rendering and the workbook decoder now load separately from the landing interface. This navigation audit covers the unloaded landing screen on localhost.

## Scope and manual checks

- Try a real file with known revenue, returns, order IDs and period coverage. Confirm that the metric definitions match the organization’s accounting and that an incomplete latest month is interpreted carefully.
- Test touch zoom, filtering and cross-filtered charts on physical phones. Use keyboard-only navigation and a screen reader on the story, data tables, filter controls, and dialog surfaces.
- Users can reopen pins. Reopening a complete source workspace or a multi-file workspace requires later phases. Advanced simulations, slide presentation output and notebook export are also outside this release.
- Live AI provider calls, native PDF fidelity, formal WCAG conformance, large wide workbooks on low-memory devices, and sessions with usability participants remain unverified.

