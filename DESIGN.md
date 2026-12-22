# Sift design

Sift is a desktop-first spreadsheet workspace with upload, analysis, and chat available on phones. It opens without an account or dataset. The three samples use the same worker and SQL pipeline as local files.

## Executive overview

The overview gives priority to business metrics and two related views of the evidence. Its left chart usually shows movement over time and its right chart shows a category breakdown. Story chapters keep the finding, its interpretation, the next check, and the evidence together. The plain-language and Analyst detail controls share the same workspace setting. At tablet widths, the assistant opens on demand. At phone widths, metrics form a two-column grid and chapters stack.

The worker sends live milestones for inferred schema, calculated metrics and the first finding. The preview contains aggregate calculations actually completed by that worker. A failed upload clears the preview and restores the previous working dataset.

Sales uses revenue, distinct identified orders, revenue per identified order, leading group and month-over-month growth when the fields exist. HR, survey, bank, marketing, inventory, grades and time series have separate metric plans. Unknown schemas get a conventional descriptive summary. A metric opens its DuckDB SQL and assumptions. Cards omit a prior-month change when the preceding calendar month is missing or its denominator is zero. For rate metrics, the change is in percentage points. A sparkline needs at least two valid monthly observations. A newest month can be incomplete.

Data health subtracts the largest observed issue rate from a maximum of 100. Blank, invalid or rule-flagged cells use all cells as the denominator. Duplicate rows use all rows. This score covers the available checks and is not a business data-quality certification. Questions shown in the assistant are drawn from actual metric plans, eligible numeric and category columns, and the focused story chapter.

The new workspace tokens in `src/studio.css` move the core type size to 15 px, use a violet accent and distinguish directional indicators with both text and arrow shape. The bright entry gradient stays within the violet accent family. Light and dark surfaces retain the same hierarchy.

## Filters and visual exploration

The worker stores an imported table and exposes a SQL view called `dataset`. Scope filters contain a validated field and a literal, a calendar period, or numeric bounds. The worker changes the view transactionally, recomputes the scorecard and story, and preserves inferred column types while scoped. Clearing restores the full profile. A filter on the same field replaces its previous condition. Drill-up removes the last filter field. Board pins preserve captured values and a scope caption. Clean requires an unfiltered source before editing or undoing.

A mark can filter when it has an explicit mapping back to source values. A bar or slice maps to its group, a time point maps to its calendar bucket, a histogram bar maps to its exact interval, and a scatter point maps to its two coordinates. The India tile map recognizes a predefined state and city vocabulary and aggregates matched cities by state. Forecast estimates, correlation pairs, and other derived summaries without an unambiguous source mark stay nonselectable. The table provides keyboard equivalents for filterable marks.

Line charts show peak and low callouts, and the prior-period toggle overlays the previous calendar bucket with a dashed line and a separate name. Gaps remain missing. Brushing and the keyboard range selector zoom locally without changing global scope. [Apache ECharts brushing and zoom actions](https://apache.googlesource.com/echarts-doc/%2Bshow/refs/heads/master/en/api/action.md)

The visual builder works with line, bar, pie, scatter, histogram, and table views. Recommendations use field types. A pie is limited to positive displayed groups from nonnegative group totals and explicitly describes its denominator. Pareto uses all-group totals for the cumulative percentage. The correlation grid is descriptive and capped at eight fields and the first 50,000 rows. The existing insight engine still requires effect and sample-size evidence before promoting a relationship to a finding. Retention views align cohorts by months from first observed activity, and RFM bands use exploratory relative scores.

## Design system

- DM Sans for controls and prose, Manrope for headings. Both fonts ship with the app.
- Type ranges from 10 px for supplemental metadata to 48 px for the opening heading. Body copy, navigation, and controls use a restrained middle range.
- Spacing uses 4 px and 8 px steps, with smaller optical adjustments in dense controls.
- Light uses a cool grey workspace, white surfaces, and violet actions. Dark uses deep violet surfaces with lighter violet emphasis. Green is reserved for local status and peach for warnings or error feedback.
- Cards use 14 px radii, low elevation, and borders. Focus rings, active navigation text, chart annotations, and labelled map tiles work alongside colour.
- Charts use a common ECharts palette and unit formatting. Each has a labelled table view. The map uses labelled tiles to communicate rough location and highlights matched states with dots.
- Dialogs use the browser’s native modal focus handling. Pointer reordering has named move-up and move-down actions. Motion follows the OS reduced-motion preference.

## Workspace and evidence

The overview leads with a plain-language finding and the chart that supports it. A curated set of findings appears in Simple mode. Insights exposes the rest, and Analyst mode adds generated SQL and a read-only editor. The assistant makes relevant suggestions from schema and the current finding. Pinning makes charts and answers retrievable without reopening chat. The report presents a compact set of findings for sharing.

Each finding has a method and SQL disclosure, along with a confidence label. Labels describe the analysis performed. “Descriptive” summarizes the working data, “Exploratory” marks heuristic or unstable results, and “Small sample” warns about limited data. These labels do not estimate a probability that the conclusion is true. Dataset classification percentages represent heuristic matches and can be overridden.

## Planner

1. Read columns as strings, then profile present values, estimated distinct counts, supported numeric and date formats, and simple boolean tokens. Infer date or numeric type at 80% valid nonblank values. Numeric summaries include min, max, median, mean, and Tukey fences. Named age and count fields have additional validation rules.
2. Infer a dataset family from column-name signatures. Analysis selection uses structural requirements directly, so changing the displayed family preserves the evidence.
3. Choose a primary numeric measure, readable category, and time column when available. Temporal coverage determines daily versus monthly headline grain. Calendar comparisons, weekday patterns, anomalies, and forecasts require appropriate observations. Missing periods remain missing. Anomaly details show each flagged value against its baseline.
4. Compute distribution, category extremes, cumulative share, large-sample group comparisons, and relationship screening. Eligibility relies on practical effect floors and sample sizes. The Pearson relationship screen uses an approximate conservative Bonferroni threshold across at most 18 numeric predictors. Group comparisons screen the two largest groups at a stricter than 5% normal threshold. Correlation supports follow-up, and causal claims require a different study design.
5. Recognize business measures only when inputs match expected column names. Cohorts use first observed activity, and basket analysis requires repeated basket IDs with multiple products. RFM uses time relative to the latest observed purchase. Funnels require explicit numeric stage order and event dates. Stage counts are independent when those fields are missing. Clustering uses three deterministic centroids with a two-measure, capped input. Geo uses a schematic grid and finite state and city lookup. English feedback uses a fixed token list and keyword tags.
6. Order findings by interpretation priority, with material quality issues promoted. Findings within the correlation screen are sorted by absolute effect. There is no single global statistical score across unrelated chart types.

Forecast bands are exploratory variability ranges. They have no calibrated coverage claim. Anomalies compare against historical values and suggest records to inspect. The app does not infer the cause of a spike.

## Privacy and AI

CSV and XLSX bytes live inside the browser. DuckDB-WASM and SheetJS run in workers, and the local engine executes approved queries over the working dataset. The query editor permits one read-only SELECT or WITH statement and rejects external-file operations. SQL exported to a different environment should be reviewed before execution.

The offline assistant converts a bounded question plan into deterministic read-only SQL. It validates names against the schema, matches category values within the current scope, and quotes literals. Calendar months without a year must resolve unambiguously. It asks for clarification when the measure, group, or scope is uncertain. Follow-ups can reuse the preceding measure and question filters. A change explanation compares adjacent periods and reports descriptive contributions. It cannot infer causes from the table.

The browser streams the calculated explanation progressively once the query returns. Inline charts and tables use the same result. The stop control interrupts the reply display or an optional provider request. An already-running local query can finish in the worker. Search indexes the current file’s conversation in memory. Loading another dataset starts a new conversation. Pinned results preserve their captured scope in IndexedDB.

AI is optional and explicitly triggered through the next-step or explanation button. The request can contain row count, sampling flag, up to 40 column types with missing and estimated distinct counts, the active chart type, aggregate operation, and result-row count. It sends no names, cell values, freeform question, SQL, or result rows. Provider prose remains qualitative. The API key is stored in memory and disappears at reload. The theme uses local storage. The offline cache holds static app assets.

The assistant describes each workspace action before applying it. Confirmed cleaning and calculated columns run transactionally with undo snapshots. Calculated columns accept existing numeric fields, numeric constants, parentheses, and basic arithmetic. Division by zero and non-finite output produce blank values. Source edits require an unfiltered working dataset. Proposals that alter scope or data expire if the profile changes. Pins remain snapshots and can be saved after the scope changes.

## Review notes

- Desktop screenshots confirmed that upload, samples, and chat fit in parallel and that the chart appears directly beneath its takeaway.
- The first tablet pass squeezed the sample cards and clipped the dataset label. The assistant now opens on demand at tablet widths, and the empty dataset label can wrap.
- In the first phone pass, the floating chat button overlapped the links near the bottom of the first viewport. A dedicated bottom row now reserves space for it. The open assistant takes the full phone width.
- The first analysis chart marked the latest value with a dot. It now also labels that point with the formatted measurement.

See [usability script](docs/USABILITY.md) for the five-person protocol.
