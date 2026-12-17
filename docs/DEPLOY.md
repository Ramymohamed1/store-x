# Deploying Store X

The shop is a single Node process and a PostgreSQL database. `render.yaml` describes both, so a deploy is a blueprint rather than a series of dashboard clicks.

## What the blueprint creates

- `store-x-db` — Postgres, free plan, Frankfurt.
- `store-x` — the web service, free plan, built with `npm ci && npm run build`.

The service runs `node dist/db/setup.js` before it starts. That applies any migration that has not run yet and seeds the catalogue only when the products table is empty, so the first boot produces a working shop and later boots change nothing.

ADMIN_PASSWORD is required in production: the app refuses to start without it, and the development default is rejected. Changing it in the dashboard and redeploying syncs the admin password on boot (see `ensureAdmin`).

## Health check

`GET /health` answers before the session and CSRF layers, so a monitor does not create a session and it still answers when the database is unreachable. It returns 200 with `{"status":"ok","database":"up"}` when the database responds and 503 with `"database":"down"` when it does not.

## Free plan, in plain terms

- The web service sleeps after a period without traffic. The first request afterwards waits for the process to start, roughly thirty seconds.
- The free Postgres instance is time limited. When it expires the shop stops reading and writing until the database is upgraded or replaced.
- Neither limit affects correctness. They affect whether a link opens instantly for a stranger, which matters if the link is going to a hiring manager.

## Demo safety

A public demo needs two things before strangers touch it:

- The admin password is not the development default and is not in the repository.
- Either the database is reset on a schedule, or the demo admin is given a read-only role. Without one of those, the first visitor who deletes a product leaves the next visitor with a broken shop.

## Running it somewhere else

Nothing here is Render specific. Any host that runs a Node process with a `DATABASE_URL` and a `SESSION_SECRET` works: build with `npm run build`, run `node dist/db/setup.js` once, then `node dist/server.js`, and point the platform's health check at `/health`.
