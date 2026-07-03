// Locked trust-tier weights (handover §4). Never use the 1.05/1.20 weights.
export const TIER_WEIGHTS = {
  tier0: 1,
  tier1: 10,
  tier2: 1000,
  tier3: 20000,
} as const;

export type Tier = 0 | 1 | 2 | 3;

// Tier 1 auto-promotion thresholds (handover §5). Age must be STRICTLY greater
// than 7 days; accurate votes must be at least 15. Both are required.
const MIN_ACCOUNT_AGE_DAYS_FOR_TIER1 = 7;
const MIN_ACCURATE_VOTES_FOR_TIER1 = 15;

export interface VoterTrust {
  isVip: boolean;
  isVeto: boolean;
  accountAgeDays: number;
  accurateVoteCount: number;
}

// Precedence: veto (3) > vip (2) > established (1) > baseline (0).
export function resolveTier(voter: VoterTrust): Tier {
  if (voter.isVeto) return 3;
  if (voter.isVip) return 2;

  const isEstablished =
    voter.accountAgeDays > MIN_ACCOUNT_AGE_DAYS_FOR_TIER1 &&
    voter.accurateVoteCount >= MIN_ACCURATE_VOTES_FOR_TIER1;
  if (isEstablished) return 1;

  return 0;
}

export function weightForTier(tier: Tier): number {
  switch (tier) {
    case 0:
      return TIER_WEIGHTS.tier0;
    case 1:
      return TIER_WEIGHTS.tier1;
    case 2:
      return TIER_WEIGHTS.tier2;
    case 3:
      return TIER_WEIGHTS.tier3;
  }
}
