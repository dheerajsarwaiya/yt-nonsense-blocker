# Trust tiers & vote weighting

**Date:** 07/02/2026 · **Status:** shipped · **Commit:** `f2b2c93`

## Summary

Votes are weighted by the voter's trust tier, resolved **at vote time** and
**snapshotted** onto the vote (later promotion never retro-rewrites old votes).
This is what makes a single trusted voter able to out-weigh a swarm of anonymous
spam.

## Tiers & weights

| Tier | Who | Weight |
|------|-----|--------|
| 0 | Any anonymous voter (default) | 1 |
| 1 | Account age > 7 days **and** ≥ 15 accurate votes | 10 |
| 2 | VIP (`is_vip`) | 1000 |
| 3 | Veto (`is_veto`) | 20000 |

Precedence: **Veto > VIP > Tier 1 > Tier 0**. An *accurate vote* is one currently
sitting on a tag whose weighted prevalence is above 30%.

## How it works

- `resolveTier` / `weightForTier` (`packages/tags/src/weights.ts`) — pure functions.
- At vote time (`packages/db/src/repos/votes.ts` → `submitTagVote`), the tier is
  resolved from the voter's flags + account age + `countAccurateVotes`, and
  `weightForTier(tier)` is stored in `tag_votes.weight_applied`.
- **Tier 1 promotion is automatic** — evaluated on every vote, no manual step.
- **VIP/Veto are manual flags** on the `voters` table. Originally set via
  `bun run db:studio` / SQL; now managed from the [admin console](./07_03_2026_admin_console.md).

## Key files
`packages/tags/src/weights.ts` · `packages/db/src/repos/votes.ts`

## Testing
- Unit (`packages/tags`): tier precedence (veto > vip > tier1 > tier0), boundaries
  (exactly 7 days / 14 accurate → still Tier 0).
- Integration (`apps/server`): a fresh voter snapshots weight 1; a voter with
  age > 7d AND ≥ 15 accurate votes is promoted to weight 10 at vote time; a veto
  vote pushes a tag past 30% against a tier-0 swarm.

## Notes
- Weights are **snapshotted** — promoting a voter doesn't change their existing
  votes' weight until they re-cast. This is intentional (auditability, no retro
  re-weighting).
