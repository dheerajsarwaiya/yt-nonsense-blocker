# YouTube Non Sense Blocker (NSB) — Implementation Handover for Opus

> **This document is a complete execution brief.** Read it top to bottom before writing code. It contains the operating rules, environment setup, monorepo conventions, exact data/API contracts, and per-phase acceptance criteria. You should be able to complete Phase 1 of NSB end-to-end from this file alone. When the doc and your instincts disagree, follow the doc; if the doc is genuinely wrong or ambiguous, use your judgement and note the deviation in your commit message.

---

## 0. Context — why this exists

YouTube is flooded with AI-generated "slop" and deceptive synthetic media (fake sports highlights, AI voice clones, fabricated events). Centralized classifiers and static blocklists both fail. **NSB is a SponsorBlock-style, crowd-sourced, upvote-only consensus system** that injects community-verified context "pills" under a YouTube video's title — **informing, not censoring**. Users cast weighted upvotes; when a tag's weighted prevalence crosses 30%, everyone sees it.

**Product feel:** native (adopts YouTube's typography, radii, dark/light CSS vars), fail-silent (never breaks YouTube), and uncluttered (≤3 pills ever).

---

## 1. How to work (operating rules — follow these)

1. **TDD.** Use the `superpowers:test-driven-development` skill. For every unit of logic write a failing test first, then implement. Pure logic (`packages/tags`) and API endpoints (`apps/server`) must have tests. The extension is verified manually (Phase 5).
2. **Phase gates.** Complete phases **in order (0→5)**. Do not start a phase until the previous phase's **Acceptance** checklist passes. Run `bun run check-types` at every phase boundary — it must be clean.
3. **One commit per phase.** Commit after each phase's acceptance passes, with a message like `feat(nsb): phase N — <summary>`. End commit messages with the required Co-Authored-By / Claude-Session trailers. Work on the current branch (`mai`); do **not** push unless asked.
4. **Fail-silent is a hard requirement.** The content script and API wrapper must NEVER throw into YouTube, log errors to the user's console, or block playback. Any backend error → the extension behaves as if there are no tags. The `GET /getVideoTags` endpoint must also return `200 {tags:[]}` on internal error rather than 5xx.
5. **Speed matters.** `getVideoTags` must be a single indexed read (no per-request recomputation). All aggregation happens at write time.
6. **Match the monorepo.** Reuse existing conventions (see §3). Use deps from the workspace `catalog:` where they exist (`zod`, `hono`, `@types/bun`, etc.). Do not introduce a second ORM, HTTP framework, or test runner.
7. **Don't scope-creep.** Build exactly Phase 1 as specified. Anything in §9 "Out of scope" stays out.
8. **Verify before claiming done.** Use the `superpowers:verification-before-completion` skill semantics: run the actual commands and paste/observe real output before saying a phase passes.

---

## 2. Environment & setup (run these first)

Prereqs: Bun `1.3.11` (repo pins it), Docker (for Postgres), Google Chrome.

```bash
bun install                     # install workspace deps
bun run db:start                # start Postgres via docker-compose (port 5432)
```

Create `apps/server/.env` (values below are fine for local dev):
```
DATABASE_URL=postgresql://postgres:password@localhost:5432/07-YT-Nonsense-blocker-extension
BETTER_AUTH_SECRET=dev_secret_at_least_32_chars_long_xxxxx
BETTER_AUTH_URL=http://localhost:3000
CORS_ORIGIN=http://localhost:3001
```
Env is validated by `packages/env/src/server.ts` (t3-env + zod). If you add a new server env var (e.g. nothing required for Phase 1), add it there — don't read `process.env` directly.

Useful commands (already defined in root `package.json`):
- `bun run dev:server` — Hono API on **:3000**
- `bun run db:generate` / `bun run db:migrate` / `bun run db:studio` — Drizzle
- `bun run check-types` — typecheck all workspaces
- Run a package's tests with `bun test` inside that package (Bun's built-in test runner).

---

## 3. Monorepo conventions (mirror these exactly)

- **Workspace name prefix:** `@07-YT-Nonsense-blocker-extension/<pkg>`. Internal deps use `"workspace:*"`.
- **New package layout** — mirror `packages/db`: a `package.json` (name, `type: module`, `exports`, `workspace:*` deps, `catalog:` for shared deps), a `tsconfig.json` that extends `packages/config/tsconfig.base.json`, and `src/`.
- **Server framework:** Hono (`apps/server/src/index.ts`). Mount new REST routes there.
- **DB:** Drizzle + `node-postgres`. Schema files live in `packages/db/src/schema/*` and are exported from `schema/index.ts`; the client is `db` from `packages/db/src/index.ts` (`createDb()`), pass `{ schema }`.
- **Validation:** `zod` (in catalog).
- **tRPC** (`packages/api`) and **better-auth** (`packages/auth`) already exist — **leave them alone**; the extension uses plain REST, not tRPC, and is anonymous (no better-auth).

---

## 4. Locked decisions (do not re-litigate)

| # | Decision | Choice |
|---|----------|--------|
| 1 | Extension | **Fresh MV3** in `apps/extension` via **WXT** (wxt.dev). Borrow SponsorBlock *concepts* only. |
| 2 | Identity | **Anonymous** SHA256 minted on install, stored in `chrome.storage.local`, sent as `X-User-ID`. No login for voting. |
| 3 | API | **Plain REST Hono** routes under `/api/v1`. Not tRPC. |
| 4 | Weights | `Tier0=1 / Tier1=10 / Tier2(VIP)=1000 / Tier3(Veto)=20000`. |

---

## 5. Consensus rules (single source of truth)

- **Prevalence:** `P_t = V_t / V_total`, where `V_t` = Σ `weight_applied` for tag *t* on a video, `V_total` = Σ over all tags on that video.
- **Visibility:** show a tag publicly only if **`P_t > 0.30`** (strictly greater).
- **Ordering + cap:** return visible tags sorted by `P_t` desc, capped at **3** (the 30% rule already bounds this to ≤3; cap defensively).
- **Max 2 active votes per (voter, video).** No downvotes; competing votes dilute via `V_total` ("implicit downvoting"). A 3rd vote is rejected → user must deselect first.
- **Trust tiers** — evaluated at vote time; the resolved weight is **snapshotted** into `tag_votes.weight_applied`:
  - `is_veto` → Tier 3 → **20000**
  - else `is_vip` → Tier 2 → **1000**
  - else (account age `> 7 days` **AND** `accurate_votes ≥ 15`) → Tier 1 → **10**
  - else → Tier 0 → **1**
  - **Accurate vote** = one of the voter's votes currently sitting on a tag whose `P_t > 0.30`.

### Tag dictionary (strict enum)

```
News/Politics/Sci-Tech : misleading_context, ai_voice_clone, fabricated_event
Sports/Gaming          : ai_simulated_match, fake_highlights, clickbait_title
Entertainment/All else : generative_ai_slop, deepfake_scam
```
The popup floats the category-relevant group to the top using the video's YouTube category (best-effort; fallback = show all groups). Reject any `tag_type` not in this enum at the API.

---

## 6. Data & API contracts (build to these)

### 6.1 Drizzle schema — `packages/db/src/schema/tags.ts`
Three tables (types: use `varchar`, `boolean`, `real`, `integer`, `timestamp with timezone`, `.defaultNow()`):

- **`voters`**: `voter_id varchar(64)` PK · `is_vip boolean default false` · `is_veto boolean default false` · `created_at timestamptz default now()`
- **`tag_votes`**: `voter_id varchar(64)` FK→`voters.voter_id` `onDelete: cascade` · `video_id varchar(20)` · `tag_type varchar(50)` · `weight_applied real` · `created_at timestamptz default now()` · **composite PK `(voter_id, video_id, tag_type)`**
- **`video_tag_aggregates`**: `video_id varchar(20)` · `tag_type varchar(50)` · `total_weighted_score real default 0` · `vote_count integer default 0` · `updated_at timestamptz default now()` · **composite PK `(video_id, tag_type)`** · **index on `video_id`**

Export all three from `packages/db/src/schema/index.ts` (keep the existing `auth` export). Table name `voters` (NOT `users`) to avoid colliding with better-auth's `user`.

### 6.2 `packages/tags` — pure logic (no DB import), with unit tests
```ts
// weights.ts
export const TIER_WEIGHTS = { tier0: 1, tier1: 10, tier2: 1000, tier3: 20000 } as const;
export function resolveTier(v: { isVip: boolean; isVeto: boolean; accountAgeDays: number; accurateVoteCount: number }): 0|1|2|3;
export function weightForTier(tier: 0|1|2|3): number;

// consensus.ts  (aggregate row = { tagType, totalWeightedScore })
export function computePrevalence(rows: AggRow[]): Array<{ tagType: string; prevalence: number }>;
export function visibleTags(rows: AggRow[]): Array<{ tagType: string; prevalence: number }>; // >0.30, desc, ≤3

// dictionary.ts
export const TAG_TYPES: readonly string[];
export function isValidTag(t: string): boolean;
export function tagsForCategory(category?: string): { top: string[]; rest: string[] };
```

### 6.3 `packages/db` — repository functions (`src/repos/votes.ts`)
```ts
getVoter(voterId): Promise<Voter | null>
upsertVoter(voterId): Promise<Voter>                     // insert if absent, record created_at
countActiveVotes(voterId, videoId): Promise<number>
countAccurateVotes(voterId): Promise<number>             // votes on tags currently P_t>0.30
insertVote(voterId, videoId, tagType, weightApplied): Promise<void>
deleteVote(voterId, videoId, tagType): Promise<void>
getMyVotes(voterId, videoId): Promise<string[]>          // tag_types
getAggregates(videoId): Promise<AggRow[]>
recomputeAggregates(videoId, tx): Promise<void>          // recompute all rows for a video from tag_votes
```
`submitTagVote` and `removeTagVote` wrap their `insert/delete + recomputeAggregates` in **one transaction** (`db.transaction(async (tx) => …)`).

### 6.4 REST endpoints — `apps/server`, mounted at `/api/v1`
Identity comes from the **`X-User-ID`** header (a 64-char hex string). Validate bodies with zod.

| Method & path | Request | Success | Errors |
|---|---|---|---|
| `GET /api/v1/getVideoTags?videoID=` | — | `200 { tags: [{ tagType, prevalence }] }` (≤3, >0.30, desc) | **never 5xx** — on any error return `200 { tags: [] }` |
| `POST /api/v1/submitTagVote` | `{ videoID, tagType }` + `X-User-ID` | `200 { ok: true, myVotes: string[] }` | `400` if invalid tag / missing header / **already has 2 active votes** (message: *"You have reached the maximum allowance of 2 active tags for this video. Please deselect a tag first."*) |
| `GET /api/v1/getMyVotes?videoID=` + `X-User-ID` | — | `200 { myVotes: string[] }` | `200 { myVotes: [] }` on error |
| `DELETE /api/v1/removeTagVote` | `{ videoID, tagType }` + `X-User-ID` | `200 { ok: true, myVotes: string[] }` | `400` on invalid input |

**CORS:** add a **dedicated permissive CORS for `/api/v1/*`** (before the existing `/*` cors, or as its own middleware): allow **any origin**, methods `GET, POST, DELETE, OPTIONS`, headers `Content-Type, X-User-ID`, `credentials: false` — because the extension calls from a `chrome-extension://…` origin with no cookies. Do not change the existing `/trpc` / `/api/auth` CORS.

---

## Phase 0 — Foundations (schema + domain package)
**Build:** `packages/db/src/schema/tags.ts` (§6.1), export from `schema/index.ts`; new `packages/tags` package (§6.2) with unit tests; run `db:generate` + `db:migrate`.
**Acceptance:**
- [ ] `bun test` in `packages/tags` green (tier resolution incl. veto>vip>tier1>tier0 precedence; prevalence math; `visibleTags` filters >0.30, sorts desc, caps 3; boundary `P_t == 0.30` is hidden).
- [ ] `bun run db:migrate` applies cleanly; the three tables + `video_id` index exist (verify in `db:studio`).
- [ ] `bun run check-types` clean.

## Phase 1 — Backend consensus API
**Build:** `packages/db/src/repos/votes.ts` (§6.3); `apps/server/src/routes/api-v1.ts` (§6.4) mounted in `apps/server/src/index.ts`; per-`/api/v1` CORS; integration tests.
**Acceptance (integration tests + curl):**
- [ ] 3rd distinct vote on a video → `400` with the exact message.
- [ ] Tier weights applied correctly (Tier0=1 baseline; a `is_veto` voter's single vote pushes a tag past 30% against many Tier-0 votes).
- [ ] `getVideoTags` returns only tags with `P_t>0.30`, ≤3, sorted desc.
- [ ] `removeTagVote` frees a slot and aggregates recompute (a previously-visible tag can drop below 30%).
- [ ] Malformed input / unknown tag / backend fault → `getVideoTags` still `200 {tags:[]}` (fail-silent); write endpoints `400` not 5xx.
- [ ] `bun run check-types` clean.

## Phase 2 — Extension scaffold + content-script injection
**Build (`apps/extension` via WXT):** `bunx wxt@latest init` (or add WXT to the workspace) → TS project. Entrypoints: content script matching `*://*.youtube.com/watch*`, and a popup (Phase 3). Add:
- `identity` util → get-or-create SHA256 voter ID in `chrome.storage.local`.
- `api` util → `fetch` wrapper adding `X-User-ID`; **fail-silent** (returns `[]`/`null`, never throws).
- content script → detect load + SPA nav (listen for `yt-navigate-finish`, guard on `location.search` `v=` param), parse `videoID`, call `getVideoTags`, inject a pill container **below** `#title h1.ytd-watch-metadata`. Idempotent: remove stale pills on navigation. Style pills with **YouTube CSS variables** so they match native dark/light mode; subtle fade-in, pill radius.
- Config the API base URL (`http://localhost:3000`) via a WXT env/const; add `host_permissions` for it.
**Acceptance (manual):**
- [ ] With the backend seeded so a tag is visible, opening that video shows the correct pill(s) within ~200ms of the title; unknown videos show nothing.
- [ ] Navigating between videos (SPA, no full reload) updates/clears pills correctly (no duplicates).
- [ ] Backend stopped → no console errors, YouTube fully functional (fail-silent).
- [ ] Pills look native in **both** dark and light mode.

## Phase 3 — Extension popup (vote / deselect)
**Build:** popup entrypoint. On open: read active tab's `videoID`; `GET getMyVotes` to mark selected tags; render a **category-aware** list from the dictionary (relevant group floated to top; content script stashes the detected category for the popup, fallback = all groups). Submit → `POST submitTagVote`; on `400` show the max-2 toast. Deselect an active tag → `DELETE removeTagVote`.
**Acceptance (manual):**
- [ ] Casting a vote changes aggregates (confirm via `getVideoTags`).
- [ ] 3rd vote blocked with the exact toast message.
- [ ] Deselect frees a slot; public pills update once thresholds shift.
- [ ] Category-relevant tags appear at the top for a News vs Sports video.

## Phase 4 — Trust tiers, promotion & VIP/Veto management
**Build:** finalize `countAccurateVotes` + account-age → Tier-1 auto-promotion at vote time; document VIP/Veto management via **`bun run db:studio`/SQL** (set `is_vip`/`is_veto`) in the extension README (no admin UI in Phase 1). Tests.
**Acceptance:**
- [ ] Test: a Veto vote (20000) overrides a swarm of Tier-0 votes to push a tag past 30%.
- [ ] Test: voter with age>7d AND ≥15 accurate votes resolves to Tier 1 (weight 10); otherwise Tier 0.
- [ ] README documents the exact Studio/SQL steps to flag VIP/Veto.

## Phase 5 — End-to-end verification
Run the full loop: `bun run db:start` → `db:migrate` → `bun run dev:server`; seed a video via the API/SQL so one tag clears 30%; build the extension (`bun run build` in `apps/extension`), load `apps/extension/.output/chrome-mv3` (WXT's output dir) as an unpacked extension; open the seeded YouTube video and confirm the pill renders natively (dark **and** light); use the popup to vote, hit the 2-vote toast, and deselect; stop the backend and confirm fail-silent. Finally run `bun run check-types` + all unit/integration suites.
**Acceptance:** every step above passes.

---

## 7. Definition of done (final checklist)
- [ ] All 6 phases' acceptance checklists pass.
- [ ] `bun run check-types` clean across the monorepo.
- [ ] Unit tests (`packages/tags`) + integration tests (`apps/server`) green.
- [ ] Extension loads unpacked, injects native-looking pills, popup voting + 2-vote limit + deselect all work, backend-down is fully fail-silent.
- [ ] One commit per phase on branch `mai`; not pushed unless the user asks.

## 8. Guardrails (do NOT)
- Do not fork SponsorBlock or import its code. Do not add tRPC/better-auth to the extension. Do not change existing `/trpc` or `/api/auth` behavior. Do not let any extension code throw into YouTube or block playback. Do not use the `1.05/1.20` weights. Do not push or open a PR unless asked.

## 9. Out of scope for Phase 1 (future)
OAuth/real accounts for voting · admin web UI for VIP/Veto (SQL/Studio for now) · rate-limiting / anti-abuse beyond the weight system · Firefox/Edge builds & store submission · retroactive re-weighting of historical votes on tier change.

## 10. Known limitations (be honest, don't over-claim)
- **Anon IDs are forgeable/re-mintable** — the model relies on Tier-0 weight (=1) being negligible; mass Tier-0 spam is *mitigated, not solved*. The PRD's "un-gameable" claim is aspirational.
- **`X-User-ID` is trusted blindly** (same posture as SponsorBlock) — acceptable for Phase 1.
- **Weights are snapshotted** at vote time; later promotion doesn't retro-rewrite old votes.
