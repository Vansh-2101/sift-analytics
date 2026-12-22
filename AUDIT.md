# Sift upgrade audit

Baseline: the existing Sift workspace with the Retail sales sample, with additional checks against the three built-in samples and six CSV fixtures. Edge captures are taken at 1440, 1024 and 390 px. Screenshots show the screen where a weakness is encountered. Several functional limitations are corroborated by the code or tests because a static screenshot cannot demonstrate a missing interaction.

| Rank | Severity | Weakness and user cost | Baseline screen |
|---:|---|---|---|
| 1 | Critical | Overview leads with rows, columns and missing cells. A decision maker has to read a full chart to learn how the business performed. | [Overview](docs/screenshots/before/1440-overview.png) |
| 2 | Critical | The assistant can calculate simple aggregates but declines scoped questions like total revenue in Delhi. Users must switch to SQL for ordinary questions. | [Assistant](docs/screenshots/before/1440-assistant.png) |
| 3 | High | Charts and the rest of the workspace share no filter state. Selecting a category cannot scope the other evidence. | [Insights](docs/screenshots/before/1440-insights.png) |
| 4 | High | Only the first evidence chart fits above the fold. A uniform sequence of large cards obscures how findings relate. | [Overview](docs/screenshots/before/1440-overview.png) |
| 5 | High | Upload progress shows activity without showing what has been understood, delaying confidence in the result. | [Start](docs/screenshots/before/1440-start.png) |
| 6 | High | Most assistant starters ask for housekeeping counts or generic definitions. They miss the measure, segments and latest change that make this dataset interesting. | [Assistant](docs/screenshots/before/1440-assistant.png) |
| 7 | High | Standard insight cards give a generic interpretation. There is no clear next check or explicit story path. | [Overview](docs/screenshots/before/1440-overview.png) |
| 8 | High | A line chart can mark its latest point. Peaks, dips and unusual values lack a consistent callout, and there is no comparison-period control. | [Insights](docs/screenshots/before/1440-insights.png) |
| 9 | High | Explore supports grouped tables and a pivot. It offers no field-to-axis chart authoring or chart recommendation. | [Explore](docs/screenshots/before/1440-explore.png) |
| 10 | High | Report lists the first findings. The manager has to infer their relative importance and suggested actions. | [Report](docs/screenshots/before/1440-report.png) |
| 11 | Medium | Simple and Analyst switches give little indication of the difference within the narrative. | [Overview](docs/screenshots/before/1024-overview.png) |
| 12 | Medium | The data-quality metrics consume valuable space but lack a unified, explainable health signal summarizing the working data. | [Overview](docs/screenshots/before/1440-overview.png) |
| 13 | Medium | Long chart sequences have no jump links, so revisiting the first result on mobile means scrolling back manually. | [Insights](docs/screenshots/before/390-insights.png) |
| 14 | Medium | At 1024 px, the persistent assistant competes with the main canvas while leaving vertical space unused. | [Overview](docs/screenshots/before/1024-overview.png) |
| 15 | Medium | Auxiliary text and controls are small, particularly on phone. Chart axes and metadata compete for attention at the same size. | [Overview](docs/screenshots/before/390-overview.png) |
| 16 | Medium | Cleaning shows affected rows and SQL. It does not illustrate representative values before and after a transformation. | [Clean](docs/screenshots/before/1440-clean.png) |
| 17 | Medium | A board is a linear list with basic reordering. It cannot be arranged into a concise presentation. | [Board](docs/screenshots/before/1440-board.png) |
| 18 | Medium | Answers have no searchable transcript or context-preserving follow-up flow. Long results push suggested questions below the fold. | [Assistant](docs/screenshots/before/390-assistant.png) |
| 19 | Medium | Explorer tables are capped result windows. There are no mini distributions, inline edits, or pinned columns in a spreadsheet-style grid. | [Explore](docs/screenshots/before/390-explore.png) |
| 20 | Low | The landing screen explains the workflow, but muted samples and the oversized drop well give little sense of the business questions Sift can answer. | [Start](docs/screenshots/before/1440-start.png) |

## Phase order

A. Ship a new entry and executive overview. Run SQL-based KPI, timing, story, association and responsive checks before starting chart authoring work.
B. Add typed filter scope, source-aware mark selection, chart comparison and a visual builder. Validate filtered SQL results and drill navigation first, then matrix evidence.
C. Extend offline question planning and schema-only optional AI, with action confirmation and searchable history.
D. Add decomposition, retrospective forecast evaluation, simulations, and multi-file data lineage.
E. Add a saved source workbench, editable rows and a replayable cleaning recipe.
F. Improve board composition, presentation, and manager exports.
G. Run cross-device, performance, and accessibility gates for the phases that ship. Capture the same viewports for the baseline and for each completed phase.
