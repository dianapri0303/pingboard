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