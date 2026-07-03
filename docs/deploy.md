# Deploying NSB (Hetzner + Dokploy)

Everything runs on one Hetzner box managed by **Dokploy** (server + Postgres +
Redis). Dokploy provides the reverse proxy + automatic HTTPS, managed DB/Redis
services with scheduled backups, Git-based deploys, and env management.

## Migration model (per-environment, canonical prod history)

Two migration histories, both generated from `packages/db/src/schema`:

- **`src/dev-migrations`** — disposable local history. Generated with
  `db:generate`, applied to your local DB with `db:migrate` (reads `DATABASE_URL`
  from `apps/server/.env`).
- **`src/prod-migrations`** — the **canonical, deployed** history. Generated
  **offline** (no DB needed) with `db:generate:prod`, and applied to every remote
  DB. This is the source of truth for what ships.

Config files (`packages/db/`), each guarded so a missing URL hard-fails instead of
hitting a default DB:

| Script | Config | Target | Migrations |
|---|---|---|---|
| `db:migrate` | `drizzle.config.ts` | local `DATABASE_URL` | dev-migrations |
| `db:generate:prod` | `drizzle-generate.config.ts` | *(offline)* | prod-migrations |
| `db:migrate:prod` | `drizzle-prod.config.ts` | `PROD_DATABASE_URL` | prod-migrations |
| `db:migrate:staging` | `drizzle-staging.config.ts` | `STAGING_DATABASE_URL` | prod-migrations |
| `db:migrate:deploy` | `drizzle-deploy.config.ts` | container `DATABASE_URL` | prod-migrations |

`db:migrate:prod` / `:staging` read URLs from `packages/db/.env` (see `.env.example`).

**Schema change workflow:** edit `src/schema` → `bun run db:generate` (dev) → test
locally → `bun run db:generate:prod` → **commit `src/prod-migrations`**. CI runs
`db:check` (drift guard): it fails if the schema changed but no prod migration was
generated/committed.

**At deploy time** the Docker entrypoint runs `db:migrate:deploy` against the
container's own `DATABASE_URL` **before** starting the server — so a deploy can
never boot on a stale schema, and a failed migration fails the deploy loudly. The
same image migrates staging or prod depending on which DB it points at.

## Dokploy setup

One project ("NSB") with three services:

1. **Postgres** (Dokploy database) — enable **scheduled S3 backups**. Note the
   internal connection string (service hostname, port **5432**).
2. **Redis** (Dokploy database) — note the internal URL.
3. **Server** (Dokploy Application, from Git):
   - Build type **Dockerfile**, path `apps/server/Dockerfile`, **context = repo root**.
   - Env vars:
     - `DATABASE_URL` → Dokploy Postgres internal string
     - `REDIS_URL` → Dokploy Redis internal string
     - `BETTER_AUTH_SECRET` → 32+ char secret
     - `BETTER_AUTH_URL` → `https://api.yourdomain.com`
     - `CORS_ORIGIN` → the web app's Vercel URL (drives the credentialed `/trpc` +
       `/api/auth` cors; `/api/v1` is already `*` for the extension)
     - `ADMIN_EMAILS` → your admin email
   - Domain `api.yourdomain.com` → Traefik auto-issues HTTPS.

The entrypoint migrates on start; no separate migration step needed. (`drizzle-kit`
ships in the image — the Dockerfile does a full `bun install`, no prune.)

## Client wiring

- **Web** (Vercel): set `VITE_SERVER_URL=https://api.yourdomain.com`.
- **Extension**: build with `WXT_API_BASE_URL=https://api.yourdomain.com` and update
  `host_permissions` in `apps/extension/wxt.config.ts` to that host.
- Cross-site auth cookies already work — better-auth is configured
  `sameSite:"none"; secure:true`, correct for web-on-Vercel + API-on-Hetzner/HTTPS.

## Verified locally
`db:migrate:deploy` against a fresh database creates the full schema (all 7 tables
incl. `user.role`); dev `db:migrate` stays a no-op after the dev/prod split; the
`db:check` drift guard passes when `prod-migrations` is committed.
