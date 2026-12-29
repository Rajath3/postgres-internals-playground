# Postgres Lab

**Trace a query, run it in PostgreSQL, then diagnose a problem on your own.**

Postgres Lab is a browser-based playground for PostgreSQL internals. It has 13 visual lessons, 13 small tasks, 13 quizzes, four live SQL experiments and three debugging cases. You can start without installing a database.

## Try it locally

Use Node.js 22.18 or newer and npm. The project was tested on Node.js 24.

```sh
git clone https://github.com/Rajath3/postgres-internals-playground.git
cd postgres-internals-playground
npm ci
npm start
```

If you have a source archive, extract it and run the last two commands from the folder containing `package.json`.

Open [localhost:4173](http://127.0.0.1:4173/). To change the port, run `PORT=8080 npm start` on macOS or Linux. The server listens on the local machine. Restart it after editing source files.

## Your first ten minutes

1. In **Query lifecycle**, select the five stages one at a time. See where the table and column names get checked.
2. Choose **Open this SQL in the editor**, then **Explain SELECT**. The live plan can differ from the lesson’s simplified model.
3. Open **SQL lab → Stale statistics**. Compare estimated and actual rows, predict what will change, then run `ANALYZE`.
4. Open **Debugging cases → Merchant import**. Pick a change that meets the stated goal. Read both plans before trying another fix.

Use **Search** or **Ctrl/⌘ + K** for definitions. **Aa** enlarges the text. Click a diagram to zoom, or switch to the animated flow. Each walkthrough can export the current step as a PNG or the whole sequence as a GIF.

## Why three versions?

| Version | Problem | What changed | What we learned |
| --- | --- | --- | --- |
| V1 · Trace | A finished query plan hides the steps leading up to it. | Added 13 step-by-step lessons, a small users table, a storage inspector, quizzes, dark mode and diagram exports. | The flow made the order of operations clear. Reusing the same icons across lessons hid changes in the data. The editor understood only a few statements. |
| V2 · Experiment | Learners needed to compare a prediction with real PostgreSQL behavior. | Added 12 topic-specific diagrams, 13 practical tasks, an in-browser PostgreSQL worker, a SQL editor and four measured experiments. | Guided controls often named the right fix. Learners could complete an exercise without diagnosing the problem. Custom plans were difficult to compare. |
| V3 · Diagnose | Learners needed to decide which change solved a specific problem and explain the evidence. | Added debugging cases, independent trials, plan pinning, recent SQL, prediction checks and a searchable glossary. Revised the layout, typography, text controls, mobile navigation and progress tracking. | The feedback now tests a measurable goal. A query can read fewer blocks and still have a poor estimate. |

## What you can explore

| Area | Lessons |
| --- | --- |
| Query processing | Query lifecycle, scan types, join algorithms, planner statistics |
| Storage and memory | Heap pages, B-tree indexes, shared buffers, TOAST |
| Concurrency | MVCC and snapshots, vacuum and bloat, locks and deadlocks |
| Durability | WAL and checkpoints, replication |

### Simulations and live SQL

**Lessons** use a small deterministic model. Query lifecycle and Heap pages share a simulated users table. The editor there accepts a subset of SELECT, INSERT, UPDATE and DELETE. Replaying a completed trace does not apply a second write. The 24 display slots, cost estimates and WAL summaries are teaching aids. The storage model assumes non-HOT updates and no open readers. Other lessons have independent examples.

**SQL lab** runs PGlite, a WebAssembly build of PostgreSQL, inside a Web Worker. Its database is independent from the walkthroughs. Opening a lesson query in the editor copies the SQL text only. Run a single statement at a time. The editor displays the first 100 returned rows. Add a LIMIT to avoid processing a large result.

The guided experiments cover stale statistics, a missing index, join strategy and physical row versions. The editor can pin one plan while you change the database or query. It warns when the compared SQL differs. The plan view uses `EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, FORMAT JSON)`. This executes the query. Individual node row counts are averages per loop. Buffer accesses include repeated visits, and a read may come from the OS cache. Timing depends on the device and cache state.

### A reproducible experiment

The seed creates four users, 2,501 stores and 54,000 orders. It first inserts 20 orders for each of 2,500 stores, runs ANALYZE, then adds 4,000 orders for store 9001. Automatic vacuuming is disabled on the demo orders table to keep this starting condition reproducible.

Run the following statements individually in **SQL editor**.

```sql
SELECT * FROM orders WHERE store_id = 9001;
```

Choose **Explain SELECT**, then **Pin this plan**. Run the next statement with **Run SQL**.

```sql
ANALYZE orders;
```

Restore the first query from **Recent statements** and explain it again. Both runs return 4,000 rows. The first estimate can be close to 20. The new estimate should be much closer to 4,000. Sampling can change the exact number. Check whether the scan changed too.

### Debugging cases

| Case | Target | Evidence |
| --- | --- | --- |
| Merchant import | Get the estimate within 10% of the actual row count. | Estimated and actual rows |
| Receipt search | Find the same receipt with at least 90% fewer shared buffer accesses. | Shared hits plus reads |
| Latest orders | Return the ten latest orders with fewer buffer accesses and no sort step. | Child nodes under Limit and shared buffer accesses |

Each case offers three changes. The worker applies one inside a transaction, executes the original query with EXPLAIN ANALYZE, and rolls back the change. The next attempt starts with the same schema and data. Caches can warm across attempts. The score uses measured plan properties, not elapsed time. The integration tests also compare returned IDs.

## Architecture and stack

```mermaid
flowchart TD
    UI[React interface] --> Sim[TypeScript lesson model]
    Sim --> Diagrams[SVG diagrams and PNG or GIF export]
    UI --> State[Browser local storage]
    UI --> Worker[SQL Web Worker]
    Worker --> PG[PGlite in memory]
    PG --> Plans[JSON plans and query results]
    Plans --> UI
```

| Part | Tools and responsibility |
| --- | --- |
| User interface | React 19, TypeScript, CSS, Inter and Lucide icons |
| Simulations | Pure TypeScript functions and SVG diagrams |
| SQL | PGlite 0.3, PostgreSQL 17 in WebAssembly, Web Workers |
| Exports | Canvas and gifenc |
| Build | esbuild, npm lockfile and a small Node HTTP server |
| Tests | Node test runner, TypeScript checks and real PGlite integration tests |

## Project layout

| Path | Purpose |
| --- | --- |
| `src/app.tsx`, `src/guide.tsx` | Navigation, playback, progress, search and definitions |
| `src/engine.ts`, `src/lessons.ts`, `src/missions.ts` | Simulated state, explanations and task checks |
| `src/diagrams.ts`, `src/art.ts`, `src/export.ts` | Topic diagrams, stage artwork and image export |
| `src/live.tsx`, `src/pgworker.ts` | SQL interface and isolated database execution |
| `src/examples.ts`, `src/cases.ts` | Seed data, experiments, debugging choices and scoring |
| `src/styles/` | Base components, SQL lab and reading layout |
| `tests/` | Lesson checks, four experiments and nine case attempts |
| `build.mjs`, `serve.mjs` | Static bundle and local server |

## Development and verification

| Command | Purpose |
| --- | --- |
| `npm ci` | Install the exact dependency tree in the lockfile. |
| `npm run check` | Check the TypeScript project without emitting files. |
| `npm test` | Run the simulation tests and in-memory PostgreSQL tests. |
| `npm run build` | Write the static app and local database assets to `dist/`. |
| `npm run verify` | Run checks, tests and the build in sequence. |
| `npm start` | Build and serve the app locally. |

For a new lesson, start with the titles, group and documentation mapping in `src/lessons.ts`. Add matching controls, stage labels, diagram, prompt, glossary terms and task. Update the lesson and task tests together. For a case, define its target and choices in `src/cases.ts`, then test every choice with the seeded database.

## Deployment and data lifetime

Serve the contents of `dist/` together over HTTP or HTTPS. Keep the worker, `.wasm`, `.data`, font and license files beside the app. Serve WebAssembly as `application/wasm`. Opening the HTML directly from disk will not reliably load the worker. The SQL engine loads only when you open a live exercise.

- The app needs no API key, external database or backend service. It uses a modern browser with WebAssembly and worker support.
- Progress, display preferences and the simulated users table live in local storage on this browser and origin. V3 reuses the earlier progress keys.
- The live database, pinned plan and recent statements are temporary. Leaving the lab or refreshing discards the live session. Changing experiments or resetting rebuilds the dataset. Stopping a long query terminates its worker.
- Concurrency, replication and recovery lessons are simulations. The in-browser database is intended for small learning workloads. Use a separate PostgreSQL installation for multi-session testing and production performance decisions.

## References

- [PostgreSQL internals and the path of a query](https://www.postgresql.org/docs/17/query-path.html)
- [Reading EXPLAIN](https://www.postgresql.org/docs/17/using-explain.html)
- [Planner statistics](https://www.postgresql.org/docs/17/planner-stats.html)
- [Page layout](https://www.postgresql.org/docs/17/storage-page-layout.html) and [heap-only tuples](https://www.postgresql.org/docs/17/storage-hot.html)
- [Transaction isolation](https://www.postgresql.org/docs/17/transaction-iso.html) and [routine vacuuming](https://www.postgresql.org/docs/17/routine-vacuuming.html)
- [Write-ahead logging](https://www.postgresql.org/docs/17/wal-intro.html)
- [PGlite documentation](https://pglite.dev/docs/)
