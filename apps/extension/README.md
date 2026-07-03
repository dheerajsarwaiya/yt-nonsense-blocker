# YouTube Non-Sense Blocker — Extension

A SponsorBlock-style, crowd-sourced, upvote-only extension that injects
community-verified **context pills** under a YouTube video's title. It informs,
it never censors. Built with [WXT](https://wxt.dev) (MV3).

See the repo root [`CLAUDE.md`](../../CLAUDE.md) for the full architecture and the
consensus rules; this README covers running the extension and managing trust.

## Prerequisites

- The NSB backend running locally: from the repo root,
  `bun run db:start` then `bun run dev:server` (API on **:3000**, Postgres on **:5441**).

## Build & load (unpacked)

```bash
# from the repo root
bun install
cd apps/extension
bun run build            # outputs .output/chrome-mv3
```

Then in Chrome: open `chrome://extensions` → enable **Developer mode** →
**Load unpacked** → select `apps/extension/.output/chrome-mv3`.

For live-reload development use `bun run dev` (launches a dev Chrome with the
extension loaded).

## Configuration

The API base URL defaults to `http://localhost:3000`. Override it at build time:

```bash
WXT_API_BASE_URL="https://your-host" bun run build
```

If you change the host, also update `host_permissions` in
[`wxt.config.ts`](./wxt.config.ts) to match.

## Identity

On first use the extension mints an anonymous 64-char hex voter id (SHA256) and
stores it in `chrome.storage.local` under `nsb_voter_id`. It is sent as the
`X-User-ID` header on votes. No login, no personal data.

## Trust tiers & vote weights

A vote's weight is resolved from the voter's tier **at vote time** and snapshotted
onto the vote — later promotion does **not** retroactively re-weight old votes.

| Tier | Who | Weight |
|------|-----|--------|
| 0 | Any anonymous voter (default) | 1 |
| 1 | Account age > 7 days **and** ≥ 15 accurate votes | 10 |
| 2 | VIP (`is_vip`) | 1000 |
| 3 | Veto (`is_veto`) | 20000 |

Precedence is Veto > VIP > Tier 1 > Tier 0. An *accurate vote* is one currently
sitting on a tag whose weighted prevalence is above 30%. Tier 1 promotion is
automatic and evaluated on every vote — no manual step. VIP and Veto are granted
manually (below).

## Managing VIP / Veto (no admin UI in Phase 1)

VIP and Veto are flags on the `voters` table. There is intentionally no admin UI
yet — grant them by hand via Drizzle Studio or SQL.

**Find a voter id:** it's the `nsb_voter_id` value in the user's
`chrome.storage.local`, or any `voter_id` in the `tag_votes` / `voters` tables.

### Option A — Drizzle Studio (GUI)

```bash
# from the repo root
bun run db:studio
```

Open the **`voters`** table, find the row by `voter_id`, and toggle `is_vip` or
`is_veto` to `true`. Save.

### Option B — SQL

Connect to Postgres (port **5441**) and run:

```sql
-- Grant VIP (weight 1000)
UPDATE voters SET is_vip = true  WHERE voter_id = '<64-char-hex-voter-id>';

-- Grant Veto (weight 20000) — a single veto vote overrides a large tier-0 swarm
UPDATE voters SET is_veto = true WHERE voter_id = '<64-char-hex-voter-id>';

-- Revoke
UPDATE voters SET is_vip = false, is_veto = false WHERE voter_id = '<...>';
```

From the running Postgres container:

```bash
docker exec -it 07-YT-Nonsense-blocker-extension-postgres \
  psql -U postgres -d 07-YT-Nonsense-blocker-extension -p 5441
```

Changes take effect on the voter's **next** vote (weights are snapshotted, so
existing votes keep their old weight until re-cast).
