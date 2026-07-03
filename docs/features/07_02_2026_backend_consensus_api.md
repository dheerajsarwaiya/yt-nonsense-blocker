# Backend consensus API

**Date:** 07/02/2026 · **Status:** shipped · **Commits:** `5456380` (schema + tags), `01504de` (API), `700bb70` (Postgres port)

## Summary

The crowd-sourced, **upvote-only** voting backend behind NSB. Users cast weighted
votes tagging a YouTube video; when a tag's weighted prevalence crosses 30%, it
becomes publicly visible. Aggregation happens **at write time** so reads are a
single indexed lookup.

## Consensus rules

- **Prevalence:** `P_t = V_t / V_total` — `V_t` = Σ `weight_applied` for tag *t* on
  a video, `V_total` = Σ over all tags on that video.
- **Visible** iff `P_t > 0.30` (strict), sorted desc, capped at 3.
- **Weights** (snapshotted at vote time): Tier0 = 1, Tier1 = 10, VIP = 1000, Veto = 20000.
- **Max 2 active votes** per (voter, video). No downvotes — competing votes dilute
  via `V_total`.

## How it works

- Schema (`packages/db/src/schema/tags.ts`): `voters`, `tag_votes` (composite PK,
  cascade FK), `video_tag_aggregates` (denormalized rollup + `video_id` index).
- Pure logic (`packages/tags`): `weights.ts` (tier resolution), `consensus.ts`
  (`computePrevalence`, `visibleTags`), `dictionary.ts` (strict tag enum).
- Repo (`packages/db/src/repos/votes.ts`): `submitTagVote`/`removeTagVote` wrap the
  write + a single-statement aggregate rebuild in one transaction.

## Endpoints — `/api/v1` (identity via `X-User-ID` header)

| Method & path | Behavior |
|---|---|
| `GET /getVideoTags?videoID=` | `200 {tags:[{tagType,prevalence}]}` (≤3, >0.30, desc). **Never 5xx** — `{tags:[]}` on any error. |
| `POST /submitTagVote` `{videoID,tagType}` | `200 {ok,myVotes}`; `400` on bad tag / missing header / 2-vote limit. |
| `GET /getMyVotes?videoID=` | `200 {myVotes:[]}` (fail-silent). |
| `DELETE /removeTagVote` `{videoID,tagType}` | `200 {ok,myVotes}`; `400` on bad input. |

A dedicated permissive CORS covers `/api/v1/*` (any origin, `Content-Type` +
`X-User-ID`, no credentials), mounted before the global credentialed CORS so the
anonymous extension can call it. `/trpc` and `/api/auth` are untouched.

## Key files
`packages/db/src/schema/tags.ts` · `packages/tags/src/{weights,consensus,dictionary}.ts`
· `packages/db/src/repos/votes.ts` · `apps/server/src/routes/api-v1.ts`

## Testing
- Unit: `cd packages/tags && bun test` (tier precedence, prevalence, visibility).
- Integration: `cd apps/server && bun test` (2-vote limit, veto-beats-swarm,
  ordering, fail-silent, CORS precedence).

## Notes
- Postgres runs on port **5441** (host and inside the compose network) — see
  `docker-compose.yml`; local `.env` uses `localhost:5441`.
- Identity is trusted blindly (same posture as SponsorBlock); anti-abuse relies on
  the weight system, not identity.
