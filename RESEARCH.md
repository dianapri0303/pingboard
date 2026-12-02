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