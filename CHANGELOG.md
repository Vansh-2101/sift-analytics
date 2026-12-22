# Sift studio upgrade

See [the ranked baseline audit](AUDIT.md) for the findings that informed the phase order.

## Phase A · Executive overview

- Added on-device upload milestones with actual schema, metric, and finding discoveries.
- Replaced row-count cards with a dataset-aware scorecard, monthly sparklines, measured changes, and source SQL. Moved structural checks into an expandable health chip.
- Added story chapters with an interpretation, a next check, keyboard-accessible chapter links, and a plain-language or Analyst detail view. The trend and breakdown fit side by side on desktop.
- Updated the assistant starters to ask about the file’s measures, groups, and findings. Added ten independently checked HR, survey and bank answers to the evaluation.
- Refreshed the entry screen and workspace with violet tokens, stronger type, brighter samples, and a tablet assistant drawer.

| Viewport | Before | Phase A |
|---|---|---|
| Desktop · 1440 | [Start](docs/screenshots/before/1440-start.png) · [Overview](docs/screenshots/before/1440-overview.png) | [Start](docs/screenshots/phase-a/1440-start.png) · [Overview](docs/screenshots/phase-a/1440-overview.png) |
| Tablet · 1024 | [Start](docs/screenshots/before/1024-start.png) · [Overview](docs/screenshots/before/1024-overview.png) | [Start](docs/screenshots/phase-a/1024-start.png) · [Overview](docs/screenshots/phase-a/1024-overview.png) |
| Phone · 390 | [Start](docs/screenshots/before/390-start.png) · [Overview](docs/screenshots/before/390-overview.png) | [Start](docs/screenshots/phase-a/390-start.png) · [Overview](docs/screenshots/phase-a/390-overview.png) |

Full screen sets are in [before](docs/screenshots/before) and [phase A](docs/screenshots/phase-a).

## Phase B · Chart interaction and visual analysis

- Chart marks backed by source fields set a shared DuckDB filter. The filter bar exposes the applied conditions, the scoped row count, drill-up, and clearing. Selecting a mark in the available table provides the keyboard equivalent.
- Timeline charts have peak and low callouts, a crosshair, a prior-calendar-period overlay, drag brushing, and a keyboard range selector. The visual builder supports drag-and-drop or select controls, type recommendations, and SQL that can be inspected.
- Insights adds a correlation matrix, Pareto breakdown, cohort-retention matrix, and customer-value segments when the required fields exist. Existing distribution, Indian tile map, and exploratory clustering views remain available.
- Split ECharts and the workbook decoder into lazy chunks. The landing UI and the CSV worker can start without loading either chart rendering or the workbook reader.

| Viewport | Phase A | Phase B |
|---|---|---|
| Desktop · 1440 | [Overview](docs/screenshots/phase-a/1440-overview.png) · [Explore](docs/screenshots/phase-a/1440-explore.png) | [Overview](docs/screenshots/phase-b/1440-overview.png) · [Chart builder](docs/screenshots/phase-b/1440-chart-builder.png) · [Heatmap](docs/screenshots/phase-b/1440-heatmap.png) |
| Tablet · 1024 | [Overview](docs/screenshots/phase-a/1024-overview.png) · [Explore](docs/screenshots/phase-a/1024-explore.png) | [Overview](docs/screenshots/phase-b/1024-overview.png) · [Chart builder](docs/screenshots/phase-b/1024-chart-builder.png) · [Heatmap](docs/screenshots/phase-b/1024-heatmap.png) |
| Phone · 390 | [Overview](docs/screenshots/phase-a/390-overview.png) · [Explore](docs/screenshots/phase-a/390-explore.png) | [Overview](docs/screenshots/phase-b/390-overview.png) · [Chart builder](docs/screenshots/phase-b/390-chart-builder.png) · [Heatmap](docs/screenshots/phase-b/390-heatmap.png) |

The [Phase B captures](docs/screenshots/phase-b) include each workspace view, the assistant, and a [dark overview](docs/screenshots/phase-b/1440-dark.png).

## Phase C · Assistant workspace

- Streams local replies after the DuckDB calculation and renders charts and tables inline. Conversation search and a wider desktop panel make results easier to revisit. The mobile assistant supports streaming cancellation and follow-up questions.
- Supports common aggregations, comparisons, ranked groups, calendar trends, and exact filters. Follow-up questions can reuse the previous measure and filter. Change explanations compare adjacent periods and show descriptive group contributions.
- Adds review cards for filtering, cleaning, undo, calculated columns, pinning, and adding current findings to a board. Source edits reuse the existing undo history. A preview expires when the workspace changes.
- Keeps optional AI commentary behind an explicit action. The provider receives schema and aggregate metadata. SQL and result values remain local.

[Previous desktop assistant](docs/screenshots/phase-b/1440-assistant.png) · [New desktop conversation](docs/screenshots/phase-c/1440-conversation.png) · [New phone conversation](docs/screenshots/phase-c/390-conversation.png)

Phases D–G remain open. Release verification includes performance, accessibility, and responsive checks from Phase G.
