# PingBoard

[![CI](https://github.com/dianapri0303/pingboard/actions/workflows/ci.yml/badge.svg)](https://github.com/dianapri0303/pingboard/actions/workflows/ci.yml)

PingBoard is an uptime monitor. It checks websites on a schedule, records whether they are up and how fast they respond, and shows uptime statistics.

> Status: in active development

## Why

I deploy my own projects on free hosting, and I want to know when they go down and how fast they respond. Building a monitor is also a practical way to learn DevOps tools: Docker, scheduled jobs, databases, CI/CD and monitoring.

## Tech stack

- Node.js, TypeScript, Express
- PostgreSQL with node-postgres (`pg`), statistics calculated in SQL
- Zod for input validation
- node-cron for scheduled checks
- Built-in `fetch` with timeouts for website checks
- Node.js test runner (`node:test`) and supertest
- Docker (multi-stage build, healthcheck, graceful shutdown) and Docker Compose
- GitHub Actions for continuous integration

## Getting started

Requirements: Docker Desktop.

```bash
git clone https://github.com/dianapri0303/pingboard.git
cd pingboard
docker compose up --build -d
```

This starts two containers: the API and a PostgreSQL database. The API waits until the database is healthy, creates the tables it needs on startup, starts the check scheduler, and both containers restart automatically if they crash.

Open http://localhost:8080/health — it returns the API status and whether the database is reachable.

Follow the scheduled checks with `docker compose logs -f api`.

Stop everything with `docker compose down`. Database data is kept in the `db-data` volume.

> The database credentials in `compose.yaml` are for local development only.

### Running the API without Docker

Requirements: Node.js 20 or newer and the database from Docker Compose.

```bash
docker compose up -d db
npm install
npm run dev
```

## How checks work

Every minute the scheduler asks the database which monitors are due: monitors that were never checked, or whose last check is older than their `intervalMinutes`. It checks all due websites in parallel and saves the results.

```
JobTrack site: up (200, 150 ms)
Broken page: down (HTTP 404)
```

The time of the last check is stored in the database, so after a restart the scheduler continues where it stopped. If the previous round of checks is still running, the next minute is skipped instead of starting duplicate checks. If the database is unavailable, the error is logged and the scheduler tries again a minute later.

A website is **up** when it answers with a `2xx` status code within 10 seconds (redirects are followed). Otherwise it is **down**, and `error` says why:

| `error` | Meaning |
|---|---|
| `HTTP 404`, `HTTP 500`, … | The server answered with an error status code |
| `No response within 10 seconds` | The request timed out |
| `ENOTFOUND` | The domain does not exist |
| `ECONNREFUSED` | The server refused the connection |
| `bad port` | The port is blocked by `fetch` for security reasons (for example `6000`) |

When the container is stopped, the API handles `SIGTERM`: it stops the scheduler, finishes open requests, closes the database connections and exits within about a second.

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | API status and database connection |
| GET | `/monitors` | List all monitored websites |
| GET | `/monitors/:id` | Get one monitor |
| POST | `/monitors` | Add a website to monitor |
| DELETE | `/monitors/:id` | Stop monitoring a website and delete its check history |
| POST | `/monitors/:id/check` | Check the website now and save the result |
| GET | `/monitors/:id/checks` | The last 20 check results, newest first |
| GET | `/monitors/:id/stats?hours=24` | Uptime and response time statistics for a period |

### Add a monitor

```bash
curl -X POST http://localhost:8080/monitors \
  -H "Content-Type: application/json" \
  -d '{"name":"Google","url":"https://www.google.com","intervalMinutes":5}'
```

| Field | Rules |
|---|---|
| `name` | required, 1–100 characters |
| `url` | required, must start with `http://` or `https://`, must be unique |
| `intervalMinutes` | optional, how often to check, whole number from 1 to 60, default 5 |

### Check a website now

```bash
curl -X POST http://localhost:8080/monitors/1/check
```

```json
{
  "id": 1,
  "monitorId": 1,
  "isUp": true,
  "statusCode": 200,
  "responseTimeMs": 182,
  "error": null,
  "checkedAt": "2026-12-07T09:30:00.000Z"
}
```

### Statistics

```bash
curl "http://localhost:8080/monitors/1/stats?hours=24"
```

```json
{
  "monitorId": 1,
  "periodHours": 24,
  "currentStatus": "up",
  "lastCheckedAt": "2026-12-14T09:30:00.000Z",
  "totalChecks": 288,
  "upChecks": 286,
  "uptimePercent": 99.31,
  "avgResponseTimeMs": 164,
  "p95ResponseTimeMs": 310
}
```

| Field | Meaning |
|---|---|
| `hours` | query parameter, whole number from 1 to 720 (30 days), default 24 |
| `currentStatus` | result of the latest check: `up`, `down` or `unknown` if there are no checks yet |
| `uptimePercent` | successful checks ÷ all checks in the period × 100, `null` without checks |
| `avgResponseTimeMs` | average response time of successful checks |
| `p95ResponseTimeMs` | 95% of successful checks were faster than this |

Response times only include successful checks, because a timeout always takes about 10 seconds and would distort the numbers. The 95th percentile shows slow responses that an average hides.

### Responses

| Code | When |
|---|---|
| `200` | Success |
| `201` | Monitor or check created |
| `204` | Monitor deleted |
| `400` | Invalid JSON, invalid id, invalid `hours` or validation errors (listed per field) |
| `404` | Monitor or route not found |
| `409` | The URL is already monitored |
| `500` | Unexpected server error |
| `503` | `/health` only: the database is down |

## Database

The API creates its tables on startup if they do not exist.

`monitors` — websites to check:

| Column | Type | Rules |
|---|---|---|
| `id` | integer | generated automatically, primary key |
| `name` | text | required |
| `url` | text | required, unique |
| `interval_minutes` | integer | default 5, between 1 and 60 |
| `created_at` | timestamp with time zone | set automatically |

`checks` — the result of every check:

| Column | Type | Rules |
|---|---|---|
| `id` | integer | generated automatically, primary key |
| `monitor_id` | integer | foreign key to `monitors.id`, checks are deleted together with their monitor |
| `is_up` | boolean | required |
| `status_code` | integer | empty when the website did not answer |
| `response_time_ms` | integer | required |
| `error` | text | the reason when the website is down |
| `checked_at` | timestamp with time zone | set automatically |

An index on `(monitor_id, checked_at DESC)` keeps "latest checks of one monitor" and statistics for a period fast as the table grows.

All queries use parameters (`$1`, `$2`) instead of building SQL strings, which protects against SQL injection.

## Tests

```bash
npm test
```

23 tests run with the built-in Node.js test runner in about two seconds. They need no internet connection and no database:

- `tests/validation.test.ts` — input rules for monitors and the statistics period
- `tests/checker.test.ts` — website checks against a local test server: up, error status, timeout, closed port and blocked port
- `tests/app.test.ts` — API responses for invalid input, broken JSON and unknown routes, using supertest without opening a port

## Continuous integration

Every push and pull request to `main` runs the [CI workflow](.github/workflows/ci.yml) on GitHub Actions:

1. **Typecheck, tests and build** — installs dependencies with `npm ci` on Node.js 24, checks types, runs all tests and compiles the code.
2. **Docker build and health check** — runs only if the first job passed. It builds the image, starts the API and PostgreSQL with `docker compose up --wait` (which waits until both containers are healthy), and calls `/health`. If something fails, the container logs are printed.

The workflow only has read access to the repository. Results are on the [Actions page](https://github.com/dianapri0303/pingboard/actions), and the badge at the top of this file shows the latest result.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Runs the API and the scheduler with automatic restart on file changes |
| `npm test` | Runs all tests |
| `npm run typecheck` | Checks TypeScript types in `src` and `tests` without building |
| `npm run build` | Compiles `src` to JavaScript in `dist/` (uses `tsconfig.build.json`) |
| `npm start` | Runs the compiled API |

## Roadmap

- [x] API with a health check
- [x] Dockerfile with a multi-stage build and a healthcheck
- [x] Docker Compose with PostgreSQL
- [x] `monitors` table
- [x] Add, list, get and delete monitors with validation
- [x] Check a website on demand and store the result
- [x] Scheduled checks and graceful shutdown
- [x] Uptime and response time statistics
- [x] Unit and API tests
- [x] GitHub Actions: tests and Docker build on every push
- [ ] Status page

## Author

Diana Prihozhyna — [GitHub](https://github.com/dianapri0303)