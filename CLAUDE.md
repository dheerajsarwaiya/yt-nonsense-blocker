# CLAUDE.md — NonsenseFlag

**NonsenseFlag** (nonsenseflag.com) is the product/brand name. "NSB" appears
throughout the code, docs, and the `@07-YT-Nonsense-blocker-extension/*` package
scope as internal shorthand — only user-facing surfaces use "NonsenseFlag".

Operating guide for this repo. The full spec lives in
[`docs/plans/i-want-to-build-snazzy-harbor.md`](docs/plans/i-want-to-build-snazzy-harbor.md)
(the single source of truth for data/API contracts, consensus rules, and per-phase acceptance).
Clean-code rules live in [`CLEAN_CODE.md`](CLEAN_CODE.md). This file is the quick reference.

## What NonsenseFlag is

A SponsorBlock-style, crowd-sourced, **upvote-only** consensus system. Users cast weighted
upvotes tagging a YouTube video (e.g. `ai_voice_clone`, `fake_highlights`). When a tag's weighted
prevalence crosses 30%, a community-verified **context pill** is injected under the video title —
**informing, not censoring**. Product feel: **native** (uses YouTube's CSS vars/typography/radii,
dark+light), **fail-silent** (never breaks YouTube), **uncluttered** (≤3 pills ever).

## Golden rules (non-negotiable)

1. **TDD.** Failing test first, then implement. Pure logic (`packages/tags`) and API endpoints
   (`apps/server`) must have tests. The extension is verified manually.
2. **Phase gates.** Do phases **0→5 in order**; don't start one until the previous phase's
   Acceptance passes. `bun run check-types` must be **clean at every phase boundary**.
3. **One commit per phase** on branch `mai`, message `feat(nsb): phase N — <summary>`, with the
   required Co-Authored-By / Claude-Session trailers. **Never push** unless asked.
4. **Fail-silent is a hard requirement.** The content script and API wrapper must NEVER throw into
   YouTube, log errors to the user's console, or block playback. Any backend error → behave as if
   there are no tags. `GET /getVideoTags` must return **`200 {tags:[]}`** on internal error, never 5xx.
5. **Aggregate at write time.** `getVideoTags` is a single indexed read — no per-request
   recomputation (CLEAN_CODE §11a). Write endpoints recompute aggregates inside the transaction.
6. **Match the monorepo** (below). Reuse `catalog:` deps. Don't add a 2nd ORM/HTTP framework/test
   runner. **Don't touch `/trpc` or `/api/auth`** behavior. No tRPC/better-auth in the extension.
7. **No scope-creep.** Build exactly the current phase; §9 "Out of scope" stays out.

## Consensus cheat-sheet (source of truth: handover §5)

- **Prevalence** `P_t = V_t / V_total` — `V_t` = Σ `weight_applied` for tag _t_ on a video;
  `V_total` = Σ over all tags on that video.
- **Visible** iff **`P_t > 0.30`** (strict). Return visible tags sorted by `P_t` **desc, capped 3**.
  Boundary `P_t == 0.30` is **hidden**.
- **Widely-flagged (social proof).** `WIDELY_FLAGGED_THRESHOLD = 100`: a visible tag whose distinct
  `vote_count > 100` returns `widelyFlagged: true` and renders **red** ("Flagged by 100+ people").
  Display only — **never** affects visibility (weighted prevalence alone does). The raw count is
  never sent to the client; only the boolean. See [feature doc](docs/features/07_04_2026_flagged_100plus_signal.md).
- **Weights:** `Tier0=1 · Tier1=10 · Tier2(VIP)=1000 · Tier3(Veto)=20000`. Resolved at vote time and
  **snapshotted** into `tag_votes.weight_applied`.
- **Tier resolution (precedence):** `is_veto`→3 · else `is_vip`→2 · else (`accountAge > 7 days`
  **AND** `accurate_votes ≥ 15`)→1 · else →0. _Accurate vote_ = a voter's vote currently sitting on
  a tag whose `P_t > 0.30`.
- **Max 2 active votes per (voter, video).** No downvotes; a 3rd vote → `400` with the exact message:
  _"You have reached the maximum allowance of 2 active tags for this video. Please deselect a tag first."_
- **Tag enum (strict — reject anything else at the API):**
  - News/Politics/Sci-Tech: `misleading_context, ai_voice_clone, fabricated_event`
  - Sports/Gaming: `ai_simulated_match, fake_highlights, clickbait_title`
  - Entertainment/All else: `generative_ai_slop, deepfake_scam`

## REST API (handover §6.4) — mounted at `/api/v1`

Identity = **`X-User-ID`** header (64-char hex). Validate bodies with zod. A **dedicated permissive
CORS** for `/api/v1/*` (any origin; `GET,POST,DELETE,OPTIONS`; headers `Content-Type, X-User-ID`;
`credentials:false`) — separate from the existing `/*` cors, which stays untouched.

- `GET /api/v1/getVideoTags?videoID=` → `200 {tags:[{tagType,prevalence,widelyFlagged}]}` (≤3, >0.30, desc). **Never 5xx.**
- `POST /api/v1/getVideoTagsBatch` `{videoIDs:string[]}` (≤50, each ≤20 chars) → `200 {results:{[videoID]:[{tagType,prevalence,widelyFlagged}]}}`. **Never 5xx.** Powers thumbnail badges — 1 request/page, Redis-cached incl. empties. See [thumbnail badges doc](docs/features/07_03_2026_thumbnail_badges.md).
- `POST /api/v1/submitTagVote` `{videoID,tagType}` → `200 {ok:true, myVotes:string[]}`; `400` on bad tag / missing header / 2-vote limit.
- `GET /api/v1/getMyVotes?videoID=` → `200 {myVotes:string[]}` (`[]` on error).
- `DELETE /api/v1/removeTagVote` `{videoID,tagType}` → `200 {ok:true, myVotes:string[]}`; `400` on bad input.

Read endpoints are Redis-cached (fail-open) and behind a fail-open per-IP rate limit (240 req/min).

## Monorepo map & commands

Bun `1.3.11` workspaces (`apps/*`, `packages/*`), Turborepo, shared version pins via `catalog:`.
Scope prefix `@07-YT-Nonsense-blocker-extension/<pkg>`; apps `server`/`web` are unscoped.

- `packages/db` — Drizzle + `node-postgres`. `db` singleton from `src/index.ts` (`createDb()` injects
  full `schema`). Schema files in `src/schema/*`, re-exported from `src/schema/index.ts`. Repos go in
  `src/repos/*`. **Two migration histories:** disposable `src/dev-migrations` (local) and canonical
  `src/prod-migrations` (deployed, generated offline). See [CI + migrations doc](docs/features/07_04_2026_ci_and_migrations.md) and [`docs/deploy.md`](docs/deploy.md).
- `packages/tags` — pure consensus/weights/dictionary logic, **no DB import**, unit-tested.
- `packages/env` — typed env via t3-env + zod. **Always** read env via
  `@07-YT-Nonsense-blocker-extension/env/server`; never `process.env` in app code. Add new vars in
  `src/server.ts`.
- `packages/config` — `tsconfig.base.json`: **strict**, `noUncheckedIndexedAccess`,
  `noUnusedLocals/Parameters`, `verbatimModuleSyntax` (**use `import type`**), `moduleResolution: bundler`.
- `apps/server` — single Hono app `src/index.ts`; REST routes in `src/routes/*`. `bun run --hot`.
- `packages/api` (tRPC) & `packages/auth` (better-auth) — **leave alone**.

**Commands** (from repo root):

- `bun install` · `bun run check-types` (typecheck all)
- `bun run db:start` — Postgres via docker-compose · `db:stop` · `db:studio`
- `bun run db:generate` + `db:migrate` (local, dev-migrations) · `db:generate:prod` (offline, canonical
  prod-migrations — **commit these**) · `db:check` (CI drift guard: fails if schema changed but no prod migration committed)
- `bun run dev:server` — Hono API on **:3000**
- `bun test` — inside a package (Bun's built-in runner; no separate config)
- **Extension** (`apps/extension`): `bun run dev` (live-reload, localhost) · `bun run build` (prod build →
  `api.nonsenseflag.com` via `.env.production`) · `bun run build:dev` (localhost) · `bun run zip` (store package)
- **CI** (`.github/workflows/ci.yml`): typecheck + `packages/tags` tests + `db:check` on push/PR.

**Env / port notes:**

- `.env` for both server and drizzle lives at **`apps/server/.env`**.
- **Postgres is on host port `5441`** (compose maps `5441:5432`) — the handover doc's `5432` is
  wrong for this repo. `DATABASE_URL=postgresql://postgres:password@localhost:5441/07-YT-Nonsense-blocker-extension`.

## Clean code (see CLEAN_CODE.md)

Guard clauses over nesting; explicit names, no magic values; DRY without over-abstracting; fail fast
on inputs. Backend-specific: **denormalize counts, never aggregate at read time** (§11a — matches the
write-time aggregation rule); **index every hot-path WHERE column** (§11c); **batch DB ops, no loops
inside transactions** — use one `CASE WHEN`/`IN()` statement (§11b); **validate request input at the
boundary with a zod schema** (§16a); route→repo layering; return explicit DTOs, not raw rows (§16c);
`import type` under `verbatimModuleSyntax`; TS strict, never `any`.

## Phase status

| Phase | Scope                                               | Status  |
| ----- | --------------------------------------------------- | ------- |
| 0     | Schema + `packages/tags` (unit tests)               | ✅ done |
| 1     | Backend consensus REST API (integration tests)      | ✅ done |
| 2     | Extension scaffold + content-script injection (WXT) | ✅ done |
| 3     | Voting UI (now inline — see below)                  | ✅ done |
| 4     | Trust tiers, promotion, VIP/Veto docs               | ✅ done |
| 5     | End-to-end verification                             | ✅ done |

## Shipped beyond the phase plan

Everything past Phase 5. One doc per feature in [`docs/features/`](docs/features/README.md);
deployment is in [`docs/deploy.md`](docs/deploy.md).

- **[Category-aware tags](docs/features/07_03_2026_category_aware_tags.md)** — common + relevant tag sets, single source of truth in `packages/tags`.
- **[Admin console](docs/features/07_03_2026_admin_console.md)** — web UI to manage VIP/Veto voters + admin roles.
- **[Redis read-cache](docs/features/07_03_2026_redis_read_cache.md)** — fail-open cache for read endpoints, invalidated on vote.
- **[Thumbnail badges](docs/features/07_03_2026_thumbnail_badges.md)** — see tags on thumbnails before clicking; batch endpoint + load safeguards.
- **[Landing page](docs/features/07_03_2026_landing_page.md)** — marketing site (Context HUD) on Vercel; `/privacy` route.
- **[CI + per-env migrations](docs/features/07_04_2026_ci_and_migrations.md)** — GitHub Actions, `db:check` drift guard, deploy-time migrations.
- **[Flagged-by-100+ signal](docs/features/07_04_2026_flagged_100plus_signal.md)** — red social-proof pills/badges (boolean only).
- **[YouTube Shorts support](docs/features/07_04_2026_youtube_shorts.md)** — pills, Add flags & badges on Shorts; survives swipe re-renders.
- **[Chrome Web Store release](docs/features/07_04_2026_chrome_web_store_release.md)** — NonsenseFlag rebrand, dev/prod API config, icons/privacy/listing.

## Design decisions (deviations from the handover spec)

The handover specified a browser-action **popup** for voting (Phase 3). During
review the user asked for on-page tagging instead, so the popup was **removed**
and replaced by an **inline widget** (`apps/extension/utils/widget.ts`) injected
under the video title:

- A single row shows the viewer's **own votes as accent-blue `✓` pills** (always
  visible, even below 30%) and **community-consensus tags as grey `ⓘ` pills**
  (>30%), followed by a **＋ Add flags** button and a **?** help button.
- **＋ Add flags** expands a category-aware tag selector (vote/deselect inline,
  max-2 message shown in-panel). **?** opens an inline help panel explaining the
  model (your votes vs community, the 30% threshold, max 2, upvote-only).
- Pills/chips **inherit YouTube's themed text color** (a `--yt-spec-*` var did not
  resolve at the injection point, so a hard-coded fallback rendered dark-on-dark
  in dark mode); neutral translucent backgrounds + YouTube-blue selected state
  read correctly in both themes.
- Widget styles are injected as a `<style>` element from the content script
  (class-based, no inline style attributes — avoids page CSP issues). The
  `apps/server` typecheck uses `tsc --noEmit` (not `tsc -b`) so it doesn't emit
  test files into `dist/`, where `bun test` would otherwise re-run stale copies.
- The same widget also renders on **Shorts** (anchored inside the reel metapanel) and,
  because the Shorts overlay rebuilds on every swipe, a debounced keep-alive
  MutationObserver re-injects it whenever it goes missing — see the
  [Shorts feature doc](docs/features/07_04_2026_youtube_shorts.md).
