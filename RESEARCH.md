# Research log

What I had to learn while building PingBoard, what did not work and what I learned. I update it as I go.

## Day 1 — 02.12.2026 · Node.js + TypeScript API

**What I needed to learn and why**

- How to set up a Node.js project with TypeScript from scratch, without a framework generator, so I understand every config file.

**What I learned**

- `tsc` compiles TypeScript to JavaScript into `dist/`. For development I use `tsx watch`, which runs TypeScript directly and restarts on changes.
- With `"module": "NodeNext"` and `"type": "module"`, imports of my own files need the `.js` extension (`./app.js`), because that is the file name after compilation.
- `strict: true` turns on the strictest type checks.
- I split the Express app (`app.ts`) from the server start (`index.ts`), so tests can use the app later without opening a port.
- A lesson from my previous project: I log "running" only on the `listening` event and handle the `error` event, so a busy port shows a clear error instead of a misleading success message.
- `/health` returns the status, how long the process has been running and the current time. Docker and the monitor itself can use it later.

**Sources**

- TypeScript `tsconfig` reference: https://www.typescriptlang.org/tsconfig/
- tsx: https://tsx.is/
- Node.js `server.listen` and its events: https://nodejs.org/api/net.html#serverlisten

## Day 2 — 03.12.2026 · Docker

**What I needed to learn and why**

- Docker was new to me. I wanted the API to run the same way on any machine and to prepare for running it together with a database.

**What I learned**

- An **image** is a packaged app with everything it needs; a **container** is a running copy of an image. A `Dockerfile` is the recipe for building the image.
- Layer caching: I copy `package.json` and `package-lock.json` and run `npm ci` before copying the source code. When only my code changes, Docker reuses the cached dependency layer and the build is much faster.
- Multi-stage build: the first stage has TypeScript and dev tools and compiles the code; the final stage only gets the compiled `dist/` folder and production dependencies (`npm ci --omit=dev`). The final image is smaller and contains no source code or build tools.
- `.dockerignore` keeps `node_modules`, `dist`, `.git` and `.env` out of the build context.
- `USER node` runs the app as a non-root user, which limits the damage if the app is ever compromised.
- `EXPOSE` only documents the port. The port is actually published with `-p 8080:8080` (host port : container port).
- `HEALTHCHECK` calls `/health` every 30 seconds. `docker ps` then shows the container as `healthy`. The Alpine image has `wget` but not `curl`, so I used `wget`.
- `--init` adds a small init process, so stop signals reach Node.js correctly. Without it, Node.js runs as process 1 in the container and may not react to stop signals as expected.
- Useful commands: `docker build`, `docker images`, `docker run -d`, `docker ps`, `docker logs`, `docker stop`.

**How I tested**

- Built the image and checked its size with `docker images`.
- Ran the container and opened `http://localhost:8080/health`.
- `docker ps` showed the container as `healthy`, and `docker logs` showed the start message.

**Sources**

- Dockerfile reference: https://docs.docker.com/reference/dockerfile/
- Multi-stage builds: https://docs.docker.com/build/building/multi-stage/
- Docker and Node.js best practices: https://github.com/nodejs/docker-node/blob/main/docs/BestPractices.md
- `docker run` reference (`--init`, `-p`, `-d`): https://docs.docker.com/reference/cli/docker/container/run/

## Day 3 — 04.12.2026 · Docker Compose and PostgreSQL

**What I needed to learn and why**

- PingBoard needs a database to store websites and check results. PostgreSQL and SQL were new to me, and I wanted to run the API and the database together with one command.

**What did not work**

- I tested what happens when the database goes down with `docker compose stop db`. I expected `/health` to return `503` with `database: down`, but the browser showed "This site can't be reached": the API had crashed too.
- `docker compose ps -a` showed the API container as `Exited`. `docker compose logs api` showed `Unhandled 'error' event` and `terminating connection due to administrator command` (PostgreSQL error code `57P01`), emitted by the connection pool.
- Cause: the node-postgres pool keeps idle connections open. When the database shuts down, the pool emits an `error` event for those connections. Without a listener for that event, Node.js treats it as an unhandled error and stops the whole process.
- Fix: I added `pool.on('error', ...)`, which logs the error and lets the API keep running. The pool opens a new connection when the database is back. I also added `restart: unless-stopped` to both services, so Docker restarts a container if it crashes for another reason.
- Lesson: testing the failure case, not only the happy path, found a real bug that would have taken the whole monitor down. I also learned to read a long Node.js error from the top: the first lines say what happened, the long object dump below is debugging detail.

**What I learned**

- Docker Compose describes several containers (services) in one `compose.yaml` file. `docker compose up --build -d` builds and starts all of them.
- Inside Compose, services reach each other by service name. The API connects to `db:5432`, not `localhost:5432`.
- A named volume (`db-data`) keeps database data when containers are removed with `docker compose down`.
- `depends_on` with `condition: service_healthy` starts the API only after the database healthcheck (`pg_isready`) passes. Without it, the API could start before the database is ready.
- I pinned the PostgreSQL major version (`postgres:17-alpine`) instead of `latest`, so an update cannot change the setup unexpectedly.
- node-postgres uses a connection pool: connections are reused instead of opening a new one for every query.
- The connection string format is `postgres://user:password@host:port/database`. The API reads it from `DATABASE_URL`, with a local default.
- `/health` now runs `SELECT 1`. It returns `200` and `database: up`, or `503` and `status: degraded` when the database is down, so the Docker healthcheck also marks the API as unhealthy.
- The credentials in `compose.yaml` are only for local development. For a real deployment they would come from secrets, not from a file in the repository.

**How I tested**

- `docker compose ps` showed both containers as `healthy`, and `/health` returned `database: up`.
- After the fix, `docker compose stop db` made `/health` return `503` with `database: down` while the API kept running. After `docker compose start db` it returned `up` again, and `docker compose logs api` showed the logged connection error.
- I ran my first SQL query inside the database container: `SELECT version();`.

**Sources**

- Compose file reference: https://docs.docker.com/reference/compose-file/
- Control startup order in Compose: https://docs.docker.com/compose/how-tos/startup-order/
- PostgreSQL Docker image: https://hub.docker.com/_/postgres
- node-postgres pooling and the pool `error` event: https://node-postgres.com/apis/pool
- Compose restart policies: https://docs.docker.com/reference/compose-file/services/#restart

## Day 4 — 05.12.2026 · First table and SQL

**What I needed to learn and why**

- How to create a table in PostgreSQL and read it from the API, because PingBoard needs to store the list of websites to monitor.

**What I learned**

- A simple migration: the API runs `CREATE TABLE IF NOT EXISTS` on startup, before it starts listening. `IF NOT EXISTS` makes it safe to run on every restart.
- Column types and rules: `INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY` for an automatic id, `TEXT NOT NULL` for required text, `UNIQUE` for the URL, `DEFAULT` values, `CHECK (interval_minutes BETWEEN 1 AND 60)` and `TIMESTAMPTZ DEFAULT NOW()`.
- The database itself protects the data: inserting the same URL twice fails with `duplicate key value violates unique constraint`, even without any check in my code.
- SQL basics: `INSERT INTO ... VALUES ...` adds a row, `SELECT ... FROM ... ORDER BY ...` reads rows.
- PostgreSQL uses `snake_case` column names, while TypeScript uses `camelCase`. I rename columns in the query with `AS "intervalMinutes"`.
- `psql` commands: `\dt` lists tables, `\d monitors` describes a table.
- An Express error handler has four parameters `(error, req, res, next)`. It logs the error and returns a short JSON message instead of an error page.

**How I tested**

- `docker compose logs api` showed `Database is ready` before `PingBoard API is running on port 8080`.
- `GET /monitors` returned `[]`, then two monitors after I inserted them with SQL.
- A duplicate URL was rejected by the `UNIQUE` constraint.
- After `docker compose restart api`, the table was not recreated and the data was still there.

**Sources**

- PostgreSQL `CREATE TABLE`: https://www.postgresql.org/docs/current/sql-createtable.html
- PostgreSQL constraints: https://www.postgresql.org/docs/current/ddl-constraints.html
- PostgreSQL identity columns: https://www.postgresql.org/docs/current/ddl-identity-columns.html
- Express error handling: https://expressjs.com/en/guide/error-handling.html

## Day 5 — 06.12.2026 · Create, get and delete monitors

**What I needed to learn and why**

- How to accept data from users safely, because anyone can send any JSON to an API.
- How to write SQL queries from code without opening the door to SQL injection.

**What did not work**

- After adding the router, TypeScript showed `Cannot find module './routes/monitorsRouter.js'` (`ts2307`) in `app.ts`, and `Cannot find module '../monitors.js'` inside the router.
- Cause: I created `monitorsRouter.ts` directly in `src/` instead of `src/routes/`. Relative imports depend on where the file is: from `src/`, `../monitors.js` points outside the source folder.
- Fix: I created the `src/routes` folder and moved the file there with `mv`. The code itself did not change.
- Lesson: when several "cannot find module" errors appear at once, check the file location before changing the code.

**What I learned**

- Zod describes validation rules once (`z.object`, `z.string().trim().min(1)`, `z.url()`, `z.number().int().min(1).max(60).default(5)`), and `z.infer` creates the TypeScript type from the same rules, so the type and the validation cannot drift apart.
- `safeParse` does not throw. It returns either the clean data or a list of issues, which I send back as `400` with one message per field.
- `refine` adds a custom rule: the URL must start with `http://` or `https://`.
- Parameterised queries (`WHERE id = $1` with the values in a separate array) protect against SQL injection, because the database always treats the values as data, never as SQL. Building SQL with template strings would let an attacker run their own commands.
- `INSERT ... RETURNING` returns the new row, including the id and timestamp created by the database, in the same query.
- `DELETE` returns `rowCount`, which tells me whether the monitor existed (`204`) or not (`404`).
- The database reports a duplicate URL with error code `23505`. I turn it into `409 Conflict` instead of a `500`.
- An Express `Router` keeps all monitor routes in one file. I also added a JSON `404` for unknown routes and a `400` for broken JSON (`entity.parse.failed`).

**How I tested**

- With `curl`: created a monitor (`201`, default interval 5), sent invalid data (`400` with errors for all three fields), sent a duplicate URL (`409`), requested ids `abc` (`400`) and `9999` (`404`), deleted a monitor (`204`, then `404` on the second try) and called an unknown route (`404`).

**Sources**

- Zod documentation: https://zod.dev/
- node-postgres parameterised queries: https://node-postgres.com/features/queries
- OWASP SQL Injection Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- PostgreSQL error codes: https://www.postgresql.org/docs/current/errcodes-appendix.html
- Express routing: https://expressjs.com/en/guide/routing.html

## Day 6 — 07.12.2026 · Checking websites and storing results

**What I needed to learn and why**

- How to check a website from code, measure its response time and decide whether it is up or down. This is the core of an uptime monitor.
- How to store many results per website and keep them connected to the website in the database.

**What I learned**

- Node.js has a built-in `fetch`, so I did not need an HTTP library.
- `AbortSignal.timeout(10000)` cancels the request after 10 seconds. Without a timeout, a website that never answers would keep the check waiting forever.
- `performance.now()` is a precise timer. I take the time before and after the request to get the response time in milliseconds.
- `response.ok` is `true` for status codes `200–299`. `fetch` follows redirects, so the final status counts.
- I cancel the response body (`response.body?.cancel()`), because I only need the status code and do not want to download the whole page.
- When a website does not answer at all, `fetch` throws a `TypeError` with the generic message `fetch failed`. The real reason is in `error.cause.code`, for example `ENOTFOUND` (the domain does not exist). A timeout throws an error named `TimeoutError`.
- A website being down is not an error in my program, it is a normal result. `checkUrl` never throws: it always returns a result that can be saved.
- A foreign key (`REFERENCES monitors (id)`) makes it impossible to save a check for a monitor that does not exist. `ON DELETE CASCADE` deletes all checks of a monitor together with the monitor.
- An index on `(monitor_id, checked_at DESC)` lets PostgreSQL find the latest checks of one monitor without reading the whole table, which matters once there are thousands of checks.
- `ORDER BY ... DESC` returns the newest rows first, and `LIMIT` caps how many rows come back.
- PostgreSQL never reuses identity numbers. A failed insert (for example, a duplicate URL) still uses up a number, so ids can have gaps.

**How I tested**

- `\dt` in `psql` showed the new `checks` table next to `monitors`, and the existing monitors were still there.
- My JobTrack site returned `isUp: true`, status `200` and a response time.
- A page that does not exist on google.com returned `isUp: false`, status `404` and `HTTP 404`.
- A `.example` domain (reserved for testing, never exists) returned `isUp: false`, no status code and `ENOTFOUND`.
- `GET /monitors/2/checks` returned the checks newest first.
- I counted checks per monitor with `GROUP BY`, deleted a monitor and counted again: its checks were gone, which shows `ON DELETE CASCADE` works.

**Sources**

- Node.js `fetch`: https://nodejs.org/api/globals.html#fetch
- `AbortSignal.timeout()`: https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static
- `Response.ok`: https://developer.mozilla.org/en-US/docs/Web/API/Response/ok
- `performance.now()`: https://developer.mozilla.org/en-US/docs/Web/API/Performance/now
- PostgreSQL foreign keys: https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-FK
- PostgreSQL indexes: https://www.postgresql.org/docs/current/indexes-intro.html
- Reserved `.example` domain (RFC 2606): https://www.rfc-editor.org/rfc/rfc2606

## Day 7 — 10.12.2026 · Scheduled checks and graceful shutdown

**What I needed to learn and why**

- An uptime monitor has to check websites on its own, every few minutes, without anyone pressing a button.
- When Docker stops the container, a check that is in progress should not be lost.

**What I learned**

- A cron expression has five fields: minute, hour, day of month, month, day of week. `* * * * *` means every minute, `0 8 * * 1-5` means 08:00 on weekdays. node-cron runs a function on such a schedule.
- Instead of one timer per website, the scheduler wakes up every minute and asks the database which monitors are due. Monitors can be added or deleted at any time, and the time of the last check survives restarts because it is stored in the database.
- SQL for "which monitors are due": `LEFT JOIN` adds each monitor's checks and keeps monitors without checks, `GROUP BY` with `MAX(checked_at)` gives the last check, and `HAVING` filters groups (`WHERE` filters rows, `HAVING` filters groups). `make_interval(mins => interval_minutes)` turns the interval column into a time span.
- The schedule fires exactly on the minute, but a check is saved a little later. Without a margin, a 5-minute monitor would really be checked every 6 minutes, so I subtract 30 seconds of tolerance.
- `Promise.allSettled` runs all due checks in parallel and waits for all of them, even if one fails. `Promise.all` would stop at the first error.
- A simple `isRunning` flag prevents overlapping rounds if the previous checks are still waiting for slow websites.
- If the database is down, the scheduler logs the error and tries again next minute instead of crashing, the same lesson as Day 3.
- Graceful shutdown: `docker stop` first sends `SIGTERM` and kills the process after 10 seconds if it does not exit. On `SIGTERM` (and `SIGINT`, which is Ctrl+C) the API now stops the scheduler, stops accepting requests with `server.close`, closes the database pool with `pool.end()` and exits with code 0.

**How I tested**

- Added a monitor with a 1-minute interval and followed `docker compose logs -f api`: in the first minute all monitors were checked, then only the 1-minute monitor every minute, while the 5- and 10-minute monitors waited for their interval.
- `GET /monitors/8/checks` showed checks about one minute apart.
- `time docker compose stop api` took under a second instead of 10, and the logs showed `SIGTERM received, shutting down` and `Shutdown complete`.

**Sources**

- node-cron: https://github.com/node-cron/node-cron
- Cron expression format: https://crontab.guru/
- PostgreSQL `GROUP BY` and `HAVING`: https://www.postgresql.org/docs/current/queries-table-expressions.html#QUERIES-GROUP
- PostgreSQL date/time functions (`make_interval`): https://www.postgresql.org/docs/current/functions-datetime.html
- `Promise.allSettled()`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled
- Node.js process signal events: https://nodejs.org/api/process.html#signal-events
- `docker compose stop`: https://docs.docker.com/reference/cli/docker/compose/stop/

## Day 8 — 14.12.2026 · Uptime and response time statistics

**What I needed to learn and why**

- The main numbers of any monitoring service: uptime percentage, average response time and a percentile, for a chosen period.
- How to calculate them in the database instead of loading every check into Node.js.

**What I learned**

- `COUNT(*) FILTER (WHERE is_up)` counts only the rows that match a condition, so one query returns all checks and successful checks together.
- Uptime = successful checks ÷ all checks × 100. I use `100.0` so the division is decimal (integer division would turn 3 ÷ 4 into 0), and `NULLIF(COUNT(*), 0)` so a period without checks returns `NULL` instead of a division-by-zero error.
- An average hides slow responses: 99 responses of 100 ms and one of 10 seconds still average about 200 ms. The 95th percentile (`percentile_cont(0.95) WITHIN GROUP (ORDER BY response_time_ms)`) is the time that 95% of checks were faster than, which is what monitoring tools usually report.
- Response times only include successful checks. A timeout is always about 10 seconds and would distort both the average and the percentile.
- node-postgres returns `bigint` and `numeric` values (the results of `COUNT`, `ROUND` and `AVG`) as strings, so they do not lose precision in JavaScript. Casting in SQL (`::int`, `::float`) returns plain numbers.
- Query parameters (`?hours=24`) always arrive as strings. `z.coerce.number()` converts them before validating the range.
- The existing index on `(monitor_id, checked_at DESC)` also speeds up statistics, because they read one monitor's checks for a time period.

**How I tested**

- Checked the statistics for my JobTrack site for 7 days (`hours=168`) and compared `totalChecks` and the average with the raw rows from `psql`.
- A monitor that is always down returned `uptimePercent: 0`, `currentStatus: down` and `null` response times.
- Without `?hours` the period was 24 hours. `hours=0` and `hours=abc` returned `400`, and an unknown monitor returned `404`.

**Sources**

- PostgreSQL aggregate functions and `FILTER`: https://www.postgresql.org/docs/current/sql-expressions.html#SYNTAX-AGGREGATES
- PostgreSQL `percentile_cont` (ordered-set aggregates): https://www.postgresql.org/docs/current/functions-aggregate.html#FUNCTIONS-ORDEREDSET-TABLE
- PostgreSQL `NULLIF`: https://www.postgresql.org/docs/current/functions-conditional.html#FUNCTIONS-NULLIF
- node-postgres data types: https://node-postgres.com/features/types
- Zod coercion: https://zod.dev/api#coercion
- Google SRE book, monitoring and percentiles: https://sre.google/sre-book/monitoring-distributed-systems/

## Day 9 — 15.12.2026 · Automated tests

**What I needed to learn and why**

- Until now I tested everything by hand with `curl`. Automated tests repeat the same checks in seconds after every change, and they are the first step towards CI.

**What did not work**

- My new test for a blocked port expected the error `bad port`, but `checkUrl` returned the generic `fetch failed`.
- Cause: on Day 6 I took the reason from `error.cause.code`. For a blocked port, the cause has a message (`bad port`) but no code, so the code fell back to the generic message of the outer error.
- Fix: if the cause has no code, `describeError` now returns the cause's message. All 23 tests pass.
- Lesson: the test found a real gap in code I had already tested by hand. Someone adding a website on port 6000 would only have seen `fetch failed`, with no idea why.

**What I learned**

- The built-in Node.js test runner (`node:test`) has `describe`, `it`, `before` and `after`, and `node:assert/strict` checks results with `assert.equal`, `assert.deepEqual` and `assert.ok`. `node --import tsx --test` runs the tests in TypeScript directly.
- Tests should not depend on the internet. I start a small local HTTP server inside the tests that answers `200`, `500` or too late, so the checks behave the same every time.
- `listen(0)` asks the operating system for any free port, so the test server never conflicts with the API on 8080. Opening and closing a port gives a port where nothing is listening, which must return `ECONNREFUSED`.
- `fetch` blocks some ports for security reasons (for example 6000) and refuses to connect to them.
- I made the timeout a parameter with a default value (`timeoutMs = 10000`), so the scheduler still waits 10 seconds while the test only waits 0.2 seconds.
- supertest sends requests straight to the Express `app` without opening a port. This works because on Day 1 I separated `app.ts` from `index.ts`.
- The API tests need no database, because invalid input is rejected before any query runs.
- Two TypeScript configs: `tsconfig.json` checks types in `src` and `tests` without creating files (`noEmit`, used by `npm run typecheck`), and `tsconfig.build.json` extends it and compiles only `src` into `dist`, so tests never end up in the Docker image.

**How I tested**

- `npm test` first showed 22 passed and 1 failed, with `actual: 'fetch failed'` and `expected: 'bad port'`. After the fix it showed 23 passed.
- `npm run typecheck` and `npm run build` finished without errors.
- `docker compose up --build -d` built the image with the new `tsconfig.build.json`, and `/health` returned `ok`.

**Sources**

- Node.js test runner: https://nodejs.org/api/test.html
- Node.js `assert`: https://nodejs.org/api/assert.html
- supertest: https://github.com/ladjs/supertest
- TypeScript `extends` in tsconfig: https://www.typescriptlang.org/tsconfig/#extends
- Fetch standard, port blocking: https://fetch.spec.whatwg.org/#port-blocking

## Day 10 — 16.12.2026 · Continuous integration with GitHub Actions

**What I needed to learn and why**

- Running tests on my laptop depends on me remembering to do it. Continuous integration (CI) runs every check automatically on a clean machine after every push, so a broken change is visible straight away.

**What I learned**

- A GitHub Actions workflow is a YAML file in `.github/workflows/`. `on` says when it runs (here: pushes and pull requests to `main`), `jobs` are groups of steps, and every job gets a fresh Ubuntu virtual machine that is thrown away afterwards, so nothing from a previous run can hide a problem.
- YAML uses indentation to show structure, and tabs are not allowed.
- `uses` runs a ready-made action (`actions/checkout` downloads the code, `actions/setup-node` installs Node.js 24, the same version as in the Dockerfile), and `run` runs a shell command, the same commands I use locally.
- `npm ci` installs exactly the versions from `package-lock.json`, which makes builds reproducible. `cache: npm` reuses downloaded packages between runs.
- If any step fails, the job stops and is marked as failed.
- `needs: test` makes the Docker job wait for the test job and skip it if tests fail.
- The Docker job tests the whole application, not just the code: `docker compose up --wait` builds the image, starts the API and PostgreSQL and waits until both healthchecks pass. Then `curl --fail` calls `/health`, which fails the step if the status is not `200`.
- `if: failure()` prints the container logs only when something went wrong, and `if: always()` stops the containers in every case.
- `permissions: contents: read` gives the workflow only read access to the repository (least privilege).
- A status badge in the README shows the latest result of the workflow.

**How I tested**

- After pushing, the Actions tab showed both jobs. The test job ran the typecheck, all 23 tests and the build; the Docker job started both containers, waited until they were healthy and got a `200` from `/health`.
- The badge at the top of the README shows the result of the latest run.

**Sources**

- GitHub Actions workflow syntax: https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions
- Building and testing Node.js: https://docs.github.com/en/actions/use-cases-and-examples/building-and-testing/building-and-testing-nodejs
- actions/checkout: https://github.com/actions/checkout
- actions/setup-node: https://github.com/actions/setup-node
- `docker compose up` (`--wait`): https://docs.docker.com/reference/cli/docker/compose/up/
- Workflow status badges: https://docs.github.com/en/actions/monitoring-and-troubleshooting-workflows/monitoring-workflows/adding-a-workflow-status-badge
- Workflow permissions: https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/controlling-permissions-for-github_token