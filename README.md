# PingBoard

PingBoard is an uptime monitor. It checks websites on a schedule, records whether they are up and how fast they respond, and shows uptime statistics.

> Status: in active development

## Why

I deploy my own projects on free hosting, and I want to know when they go down and how fast they respond. Building a monitor is also a practical way to learn DevOps tools: Docker, scheduled jobs, databases, CI/CD and monitoring.

## Tech stack

- Node.js, TypeScript, Express
- Planned: PostgreSQL, Docker and docker-compose, scheduled checks, GitHub Actions

## Getting started

Requirements: Node.js 20 or newer.

```bash
git clone https://github.com/dianapri0303/pingboard.git
cd pingboard
npm install
npm run dev
```

Open http://localhost:8080/health — it returns the server status.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Runs the API with automatic restart on file changes |
| `npm run build` | Compiles TypeScript to JavaScript in `dist/` |
| `npm start` | Runs the compiled API |

## Roadmap

- [x] API with a health check
- [ ] Docker and docker-compose with PostgreSQL
- [ ] Monitors: add, list and delete URLs
- [ ] Scheduled checks and stored results
- [ ] Uptime and response time statistics
- [ ] Tests and GitHub Actions
- [ ] Status page

## Author

Diana Prihozhyna — [GitHub](https://github.com/dianapri0303)