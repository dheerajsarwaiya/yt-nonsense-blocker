# Thumbnail warning badges

**Date:** 07/03/2026 · **Status:** shipped · **Commit:** `55d7dc5`

## Summary

Surfaces community-verified tags **on video thumbnails** across YouTube (home feed,
search, watch-page sidebar, channel pages) as a compact corner badge — so you can
spot AI slop / deepfakes **before** clicking, not just on the watch page.

A flagged thumbnail shows `ⓘ <top tag>` (bottom-left, with `+N` if there are more,
and a `title` listing all). The badge is `pointer-events: none`, so it never blocks
the video link.

## Load safeguards (why it's cheap & crash-safe)

Thumbnail tagging is a big traffic multiplier (a search/home page = ~20 lookups vs
1 on a watch page), so the whole feature is built around these:

1. **Batch endpoint** — 1 request per page (≤50 video IDs), not 20.
2. **Redis cache, empties included** — most videos have no tags → the answer is
   `[]`, served from Redis, **never touching Postgres**.
3. **Extension session cache** — each video id is fetched once per session.
4. **IntersectionObserver + debounce** — only thumbnails scrolled into view fetch.
5. **Fail-open per-IP rate limit** (240 req/min) on the read endpoints.
6. **Fail-silent everywhere** — overloaded/down server ⇒ no badges, YouTube unaffected.

Cost: a single small VPS (server + Postgres + Redis) handles this comfortably —
the hot path is "serve empty from Redis."

## Backend

- **Repo** `getAggregatesForVideos(videoIds)` (`packages/db/src/repos/votes.ts`):
  one indexed `WHERE video_id IN (...)` read, grouped by video in JS.
- **Endpoint** `POST /api/v1/getVideoTagsBatch` (`apps/server/src/routes/api-v1.ts`):
  body `{ videoIDs: string[] }` (zod `.max(50)`, each ≤20 chars). Returns
  `200 { results: { [videoID]: [{tagType,prevalence}] } }`, **never 5xx**. Flow:
  Redis `MGET` → serve hits; one DB query for misses → `visibleTags` per video →
  cache misses (incl. empties) → merge.
- **`lib/redis.ts`** (new): a single shared fail-open/fail-fast `RedisClient`
  (extracted from `cache.ts`) used by the cache and the limiter.
- **`lib/cache.ts`**: `getCachedVideoTagsBatch` (MGET → hits + misses) /
  `setCachedVideoTagsBatch`.
- **`lib/rate-limit.ts`** (new): fail-open fixed-window counter in Redis, keyed by
  IP (`x-forwarded-for`). Over limit ⇒ fail-silent empty; Redis unset/down ⇒ allow.

## Extension

- **`utils/api.ts`** `getVideoTagsBatch(videoIds)` — POST, fail-silent `{}` on error.
- **`utils/thumbnails.ts`** (new): detects thumbnail anchors
  (`a#thumbnail[href*='watch?v=']` + the newer `a.yt-lockup-view-model-wiz__content-image`),
  registers them via a debounced **MutationObserver** (infinite scroll / SPA nav),
  fetches via an **IntersectionObserver** (only visible), caches per session
  (incl. empties), batches (≤50), and injects the corner badge. Handles YouTube's
  node recycling (re-checks the current videoId per node).
- **`entrypoints/content.ts`**: `matches` broadened from `youtube.com/watch*` to
  `youtube.com/*`; starts the tagger. The watch-page widget still renders only when
  a `videoID` is in the URL.

## Key files
`packages/db/src/repos/votes.ts` · `apps/server/src/lib/{redis,cache,rate-limit}.ts`
· `apps/server/src/routes/api-v1.ts` · `apps/extension/utils/{api,thumbnails}.ts`
· `apps/extension/entrypoints/content.ts`

## Testing / verification
- Backend (`cd apps/server && bun test`): batch returns per-video visible tags;
  unknown videos → `[]`; over the 50-id cap or malformed body → `200 {results:{}}`.
  Verified live: hits **and empties** are cached in Redis.
- Extension (manual): build + reload → search a **seeded flagged video** → its
  thumbnail shows the badge; others show nothing; DevTools → Network shows **few,
  batched** `getVideoTagsBatch` calls; stop the backend → no badges, no errors.

## Notes / future
- **Selectors** (`THUMB_SELECTORS`) are best-effort against YouTube's live DOM and
  may need occasional updates.
- **Privacy:** batch-by-video-id sends a browsing signal to the server (same posture
  as the watch page, higher volume). Future: SponsorBlock-style **hash-prefix**
  batching so the server never sees exact video ids.
- The rate-limit window/max are constants in `lib/rate-limit.ts` (could move to env).
