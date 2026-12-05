# PingBoard

PingBoard is an uptime monitor. It checks websites on a schedule, records whether they are up and how fast they respond, and shows uptime statistics.

> Status: in active development

## Why

I deploy my own projects on free hosting, and I want to know when they go down and how fast they respond. Building a monitor is also a practical way to learn DevOps tools: Docker, scheduled jobs, databases, CI/CD and monitoring.

## Tech stack

- Node.js, TypeScript, Express
- PostgreSQL with node-postgres (`pg`)
- Docker (multi-stage build, healthcheck) and Docker Compose
- Planned: scheduled checks, GitHub Actions

## Getting started

Requirements: Docker Desktop.

```bash
git clone https://github.com/dianapri0303/pingboard.git
cd pingboard
docker compose up --build -d
```

This starts two containers: the API and a PostgreSQL database. The API waits until the database is healthy, creates the tables it needs on startup, and both containers restart automatically if they crash.

Open http://localhost:8080/health — it returns the API status and whether the database is reachable.

Stop everything with `docker compose down`. Database data is kept in the `db-data` volume.

> The database credentials in `compose.yaml` are for local development only.

### Running the API without Docker

Requirements: Node.js 20 or newer and the database from Docker Compose.

```bash
docker compose up -d db
npm install
npm run dev
```

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | API status and database connection |
| GET | `/monitors` | List of monitored websites |

### Health check

| Field | Meaning |
|---|---|
| `status` | `ok` when everything works, `degraded` when the database is down |
| `database` | `up` or `down` |
| `uptimeSeconds` | How long the API process has been running |
| `timestamp` | Current server time |

It returns HTTP `200` when the database is up and `503` when it is down, so Docker marks the container as unhealthy. The API keeps running while the database is down and reconnects when it is back.

## Database

The API creates the `monitors` table on startup if it does not exist:

| Column | Type | Rules |
|---|---|---|
| `id` | integer | generated automatically, primary key |
| `name` | text | required |
| `url` | text | required, unique |
| `interval_minutes` | integer | default 5, between 1 and 60 |
| `created_at` | timestamp with time zone | set automatically |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Runs the API with automatic restart on file changes |
| `npm run build` | Compiles TypeScript to JavaScript in `dist/` |
| `npm start` | Runs the compiled API |

## Roadmap

- [x] API with a health check
- [x] Dockerfile with a multi-stage build and a healthcheck
- [x] Docker Compose with PostgreSQL
- [x] `monitors` table and list endpoint
- [ ] Add and delete monitors through the API
- [ ] Scheduled checks and stored results
- [ ] Uptime and response time statistics
- [ ] Tests and GitHub Actions
- [ ] Status page

## Author

Diana Prihozhyna — [GitHub](https://github.com/dianapri0303)