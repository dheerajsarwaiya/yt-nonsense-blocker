# CI + per-environment migrations

**Date:** 07/04/2026 · **Status:** shipped · **Commits:** `d2aae7f` (per-environment migration configs + deploy-time migrations), `4e26507` (GitHub Actions + migration drift check)

> Deployment topology (Hetzner + Dokploy) is documented in
> [`docs/deploy.md`](../deploy.md). This doc focuses on **CI** and the **migration
> model** that CI guards.

## Summary

A GitHub Actions pipeline that typechecks, runs unit tests, and — most importantly —
**fails the build if the schema changed but the canonical prod migration wasn't
generated and committed**. Backed by a two-history migration split so local iteration
never pollutes the deployed history.

## CI workflow (`.github/workflows/ci.yml`)

Single job `checks` on `ubuntu-latest`, triggered on push to `[main, mai]` and on all
pull requests. `SKIP_ENV_VALIDATION: "1"` (no real app env in CI). Steps:

1. `actions/checkout@v4`
2. `oven-sh/setup-bun@v2` pinned to bun `1.3.11`
3. `bun install --frozen-lockfile`
4. `bun run check-types` (turbo, all packages)
5. `cd packages/tags && bun test` (pure consensus logic)
6. `bun run db:check` — migration drift guard

## `db:check` drift guard

`packages/db` script:

```jsonc
"db:check": "drizzle-kit generate --config=drizzle-generate.config.ts --name ci_drift_check && { [ -z \"$(git status --porcelain src/prod-migrations)\" ] || { echo 'Schema drift: prod migration missing…'; exit 1; }; }"
```

It runs the **offline** generate config against `src/prod-migrations`. If that produces
any uncommitted change, `git status --porcelain src/prod-migrations` is non-empty and CI
exits 1. In plain terms: **change the schema, forget to `bun run db:generate:prod` and
commit it → red build.** Generation needs no database (`drizzle-generate.config.ts` has
no `dbCredentials`). Marked `cache: false` in `turbo.json`.

## Two migration histories

Both generated from `packages/db/src/schema`:

- **`src/dev-migrations`** — disposable local history. `db:generate` + `db:migrate`
  (`drizzle.config.ts`, reads `DATABASE_URL` from `apps/server/.env`).
- **`src/prod-migrations`** — canonical, deployed history. Generated **offline** by
  `db:generate:prod`, applied to every remote DB. Source of truth for what ships.

| Script | Config | Target | Migrations |
|---|---|---|---|
| `db:migrate` | `drizzle.config.ts` | local `DATABASE_URL` | dev |
| `db:generate:prod` | `drizzle-generate.config.ts` | *(offline)* | prod |
| `db:migrate:prod` | `drizzle-prod.config.ts` | `PROD_DATABASE_URL` | prod |
| `db:migrate:staging` | `drizzle-staging.config.ts` | `STAGING_DATABASE_URL` | prod |
| `db:migrate:deploy` | `drizzle-deploy.config.ts` | container `DATABASE_URL` | prod |

Each config **hard-fails on a missing URL** rather than silently hitting a default DB.
Staging has no `db:generate:staging` on purpose — it applies the same `prod-migrations`
folder, so what you verify on staging is byte-for-byte what ships.

## Deploy-time migration

`apps/server/Dockerfile` runs migrations **before** the server boots:

```dockerfile
CMD ["sh", "-c", "cd packages/db && bun run db:migrate:deploy && cd /app/apps/server && bun dist/index.mjs"]
```

`db:migrate:deploy` (`drizzle-deploy.config.ts`, guarded on the container's own
`DATABASE_URL`) applies `prod-migrations`. A deploy therefore can never boot on a stale
schema, and a failed migration fails the deploy loudly. The same image migrates staging
or prod depending on which `DATABASE_URL` it points at.

## Schema-change workflow

edit `src/schema` → `bun run db:generate` (dev) → test locally → `bun run
db:generate:prod` → **commit `src/prod-migrations`**. CI's `db:check` enforces the last
step.

## Key files

`.github/workflows/ci.yml` · `packages/db/package.json` ·
`packages/db/drizzle*.config.ts` · `apps/server/Dockerfile` · `turbo.json`
