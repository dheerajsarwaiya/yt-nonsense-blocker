# "Flagged by 100+ people" signal

**Date:** 07/04/2026 · **Status:** shipped · **Commits:** `4252669` (signal on hover), `812cec6` (show it on your own vote pill too), `70d3239` (red background)

## Summary

Adds **social proof** to a visible tag: when more than 100 distinct people have flagged
a (video, tag), its pill turns **red** and its tooltip reads *"Flagged by 100+ people"* —
on watch-page pills, thumbnail badges, and the viewer's own vote pill. The **exact
count is never sent to the client**; only a boolean ships.

## Why a boolean, not the count

Prevalence is weighted (a Veto/VIP vote can make a tag visible off a single high-weight
vote), so exposing the raw number would be misleading. The raw count drives only the
`widelyFlagged` boolean; visibility stays governed purely by prevalence. **The count
affects display only, never visibility.**

## Backend

- **Storage** — `video_tag_aggregates.vote_count` (`packages/db/src/schema/tags.ts`),
  an `integer` denormalized at write time. `recomputeAggregates()`
  (`packages/db/src/repos/votes.ts`) sets it to `COUNT(*)` of `tag_votes` for the
  (video, tag) — one row per voter (PK `(voterId, videoId, tagType)`), i.e. distinct
  people. Recomputed inside the `submitTagVote` / `removeTagVote` transactions.
- **Threshold** — `WIDELY_FLAGGED_THRESHOLD = 100` (`packages/tags/src/consensus.ts`),
  applied strictly (`voteCount > 100`, so 101+).
- **Fold-in** — `computePrevalence()` sets `widelyFlagged: row.voteCount > THRESHOLD`
  on each row; `visibleTags()` still filters/sorts on `prevalence` only (>0.30, desc,
  cap 3). `widelyFlagged` rides along on whichever rows are already visible.
- **DTO** — `TagPrevalence { tagType, prevalence, widelyFlagged }` is returned by both
  `GET /api/v1/getVideoTags` (`{ tags }`) and `POST /api/v1/getVideoTagsBatch`
  (`{ results }`). The DTO has **no count field**; the raw `voteCount` (on the DB-only
  `AggRow`) never leaves the server. The Redis cache stores `TagPrevalence[]`, so the
  boolean survives caching — no cache-shape change.

## Extension

Mirror type `VideoTag { tagType, prevalence, widelyFlagged? }` (`apps/extension/utils/api.ts`).

- **Watch-page pills** (`utils/widget.ts`): class `nsb-pill--flagged` (red `#d32f2f`,
  white text), declared **after** `nsb-pill--mine` so red wins over the blue "your vote"
  color. `communityPill()` sets the class + tooltip; `myVotePill()` shows *"Your vote ·
  flagged by 100+ people"*. Because a tag you voted for renders as the blue pill (not the
  grey community one), `render()` collects the flagged tag types into a `Set` from the
  community list and passes the flag into `myVotePill()`.
- **Thumbnail badges** (`utils/thumbnails.ts`): `nsb-thumb-badge--flagged` turns the
  corner badge red if **any** of the video's visible tags is widely flagged, with a
  *"Flagged by 100+ people · …"* tooltip prefix.

## Key files

`packages/tags/src/consensus.ts` · `packages/db/src/schema/tags.ts` ·
`packages/db/src/repos/votes.ts` · `apps/server/src/routes/api-v1.ts` ·
`apps/extension/utils/{api,widget,thumbnails}.ts`

## Notes

- A widely-flagged tag below 30% prevalence still doesn't appear at all — **except** as
  the viewer's own always-shown vote pill, which will carry the red styling.
- `WIDELY_FLAGGED_THRESHOLD` is a constant in `packages/tags`; changing it is a one-line
  change with unit-test coverage in that package.
