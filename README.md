# Sift

Sift is a browser-based analytics workspace for CSV and Excel files. It reads the file on your device, builds an executive scorecard and a guided story, and lets you ask questions, repair data, and assemble a board or report. Metrics and findings link to their DuckDB SQL.

## Quickstart

Requires Node.js 20 or later.

```sh
npm ci
npm run build
npm run preview
```

Open the local URL printed by Vite. Use `npm run dev` for development. Retail sales, People analytics, and Customer feedback are available from the first screen. Six CSV fixtures are in [data](data/).

## Quash GTM Intelligence

Open `/?case=quash` on the case-study branch. Visit [the case study](docs/QUASH.md) for the research, SQL workflow and separate preview instructions.

## Screenshots

![Executive summary with the Retail sales sample](docs/screenshots/phase-b/1440-overview.png)

[Desktop start](docs/screenshots/phase-b/1440-start.png) · [Tablet](docs/screenshots/phase-b/1024-overview.png) · [Phone](docs/screenshots/phase-b/390-overview.png) · [Phone assistant](docs/screenshots/phase-b/390-assistant.png) · [Before and after](CHANGELOG.md)

Select a source-backed chart mark to narrow the analysis, or use Filter data. Clear all restores the original scope. Explore has a drag-and-drop chart builder and the existing pivot and SQL tools. Insights offers heatmaps, Pareto, and RFM when the underlying columns support them.

The assistant streams local replies with inline evidence. Try “top 3 products by revenue”, “total revenue where region = Delhi”, or follow a calculation with “now by product”. Say “filter to Delhi”, “remove duplicates”, or “pin this” to review a workspace action. Search is available in the assistant header.

The Insights page automatically requests a Groq review after profiling. It recommends a chart, a caveat and a follow-up from locally verified findings. Set `GROQ_API_KEY` as a Vercel server-side environment variable for the Preview environment. Visitors do not need a key. Column names and redacted finding summaries are sent to Groq; raw spreadsheet rows stay in the browser. If the service is not configured or unavailable, calculated findings still work. Generated explanations should be checked against the displayed SQL and charts.

## Architecture

```mermaid
flowchart LR
  Input["CSV / XLSX / sample"] --> Engine["Analysis Web Worker"]
  Engine --> Excel["SheetJS workbook reader"]
  Engine --> DB["DuckDB-WASM Worker"]
  DB --> Plan["SQL profile and analysis planner"]
  Plan --> Workspace["React workspace and ECharts"]
  Workspace --> Chat["Local SQL assistant"]
  Chat --> Engine
  Workspace --> Board["Local IndexedDB board"]
  Board --> Exports["HTML, print / PDF, PNG, XLSX, SQL, Python"]
  Chat -. Explicit opt-in summary request .-> AI["OpenAI API"]
```

Vite packages the two workers, WASM, chart code, and fonts with the site. CSV ingestion and SQL run in DuckDB-WASM. XLSX decoding runs in the analysis worker, and worksheet switches reuse the decoded workbook. The React UI requests a 1,000-row result window and virtualizes long tables. Mutating data uses transactions, and cleaning keeps local undo snapshots. [DuckDB-WASM ingestion](https://duckdb.org/docs/clients/wasm/data_ingestion) · [SheetJS setup](https://docs.sheetjs.com/docs/getting-started/installation/frameworks/)

## Privacy and offline use

Files, SQL, chat history, and calculations run on your device. Workspace pins and notes are saved in IndexedDB for this browser and site. Pin snapshots may contain data values. Removing a pin removes it from the saved board. Clear the site's storage to remove the local board, theme, and offline cache.

A production build served from HTTPS or localhost installs a service worker and caches the static app on the first connected visit. Once the service worker is active, uploads and offline chat work without a connection. Give the first visit time to cache the WASM binary. Private browsing or site-storage limits can prevent persistence.

The optional AI buttons ask OpenAI for qualitative commentary. They send fixed instructions with column types, summary counts, chart type, and aggregate result metadata. Data values, filenames, column names, prompts, and SQL remain local. The API key is held in memory. All calculations use local DuckDB.

## Deploy

Run `npm ci` and `npm run build`. Publish the contents of `dist/` with a static HTTPS host and serve `index.html` at the site path. Publish the asset directory and offline worker alongside it. Configure `.wasm` responses as `application/wasm`. No server API, credentials, or environment variables are needed. The build uses relative asset paths, so it can be served from a subdirectory.

## Tests and limits

Install a Playwright browser with `npx playwright install chromium`, then run `npm test`. On Windows with Edge installed, set `$env:SIFT_BROWSER='msedge'` before running the suite. The test command creates an isolated build in `dist-test/`. See [verification](docs/VERIFICATION.md), [design](DESIGN.md), and the [five-person usability script](docs/USABILITY.md).

- UTF-8 CSV and XLSX are supported. CSV files above 64 MiB use a labelled prefix preview capped at 2,00,000 readable rows. Workbooks up to 24 MiB are accepted and large sheets are previewed. Sheets wider than 240 columns are rejected. Device memory and workbook structure can lower practical limits.
- Dates support ISO and a set of day-first formats. Currency assumes rupees for columns with financial names. Analysts can inspect the SQL before relying on a derived measure.
- The local assistant recognizes a defined set of requests. It can group a calculation by a named column. Use the workspace filter bar before asking a scoped question, or use Analyst SQL for custom predicates. Forecasts and clustering are exploratory. Ordered funnels require dates and an explicit stage order. City matching and English keyword tags use finite dictionaries.
- Exports are local. HTML and Excel include evidence tables, PNG includes a compact board graphic, and PDF uses the browser’s print dialog. For Python export, place the source CSV alongside the script as `dataset.csv` and install pandas and DuckDB in your Python environment.
