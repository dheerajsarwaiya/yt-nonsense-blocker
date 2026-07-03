# Redis read-cache for getVideoTags

**Date:** 07/03/2026 · **Status:** shipped · **Commit:** `625f439`

## Summary

A SponsorBlock-style **read cache** for the hottest endpoint (`getVideoTags`):
cache the result in Redis, and **invalidate on write** (vote submit/remove). Keeps
the existing write-time aggregation — no batched writes. Popular videos stop
hitting Postgres on every read.

## Design

- **Cache module** (`apps/server/src/lib/cache.ts`): Bun-native `RedisClient`,
  created **only when `REDIS_URL` is set** (otherwise a transparent no-op).
- **Read path** (`getVideoTags`): check Redis → hit returns cached tags → miss reads
  `video_tag_aggregates`, computes `visibleTags`, caches with a 5-min TTL.
- **Invalidation**: `submitTagVote` / `removeTagVote` delete the video's key after a
  successful write. Aggregates only change through these two paths, so this is
  complete. (Admin VIP/Veto changes don't recompute aggregates → no invalidation.)
- Caching lives in the **server layer**; `packages/db` stays Redis-free.

## Fail-open **and** fail-fast (critical)

The cache must never delay or break the endpoint. Every op is:
- **Fail-open** — swallows errors and falls back to Postgres.
- **Fail-fast** — bounded by a **200 ms** timeout and `enableOfflineQueue: false`,
  so an unset / down / slow Redis can't hang the request or pile up commands.

Verified: with Redis **stopped**, `getVideoTags` still returns `200` in ~**49 ms**.
(The first implementation hung 5 s per op — caught in verification and fixed.)

## Key files
`apps/server/src/lib/cache.ts` · `apps/server/src/routes/api-v1.ts` ·
`packages/env/src/server.ts` (`REDIS_URL`) · `docker-compose.yml` (redis service) ·
`apps/server/tsdown.config.ts` (externalizes `"bun"`)

## Run it
```bash
docker compose up -d postgres redis   # redis on :6379
# apps/server/.env: REDIS_URL=redis://localhost:6379
bun run dev:server
```
Cache key: `nsb:videoTags:<videoId>`. Inspect: `docker exec … redis-cli KEYS "nsb:*"`.

## Testing
`cd apps/server && bun test` (cache.test.ts) — fail-open path always runs; a
round-trip + invalidation test runs only when a live Redis is reachable. The full
suite is green **with Redis up and down**.
