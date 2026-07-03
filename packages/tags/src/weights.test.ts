import { describe, expect, it } from "bun:test";

import { resolveTier, TIER_WEIGHTS, weightForTier } from "./weights";

const baseVoter = {
  isVip: false,
  isVeto: false,
  accountAgeDays: 0,
  accurateVoteCount: 0,
};

describe("resolveTier", () => {
  it("returns Tier 0 for a brand-new anonymous voter", () => {
    expect(resolveTier(baseVoter)).toBe(0);
  });

  it("returns Tier 3 for a veto voter (veto beats vip)", () => {
    expect(resolveTier({ ...baseVoter, isVeto: true, isVip: true })).toBe(3);
  });

  it("returns Tier 2 for a vip voter who is not veto", () => {
    expect(resolveTier({ ...baseVoter, isVip: true })).toBe(2);
  });

  it("returns Tier 1 when account age > 7 days AND accurate votes >= 15", () => {
    expect(
      resolveTier({ ...baseVoter, accountAgeDays: 8, accurateVoteCount: 15 }),
    ).toBe(1);
  });

  it("stays Tier 0 at the age boundary (exactly 7 days is not > 7)", () => {
    expect(
      resolveTier({ ...baseVoter, accountAgeDays: 7, accurateVoteCount: 50 }),
    ).toBe(0);
  });

  it("stays Tier 0 when accurate votes are below 15", () => {
    expect(
      resolveTier({ ...baseVoter, accountAgeDays: 30, accurateVoteCount: 14 }),
    ).toBe(0);
  });

  it("requires BOTH age and accurate-vote thresholds for Tier 1", () => {
    expect(
      resolveTier({ ...baseVoter, accountAgeDays: 30, accurateVoteCount: 0 }),
    ).toBe(0);
    expect(
      resolveTier({ ...baseVoter, accountAgeDays: 0, accurateVoteCount: 100 }),
    ).toBe(0);
  });

  it("vip precedence: an established vip still resolves to Tier 2, not Tier 1", () => {
    expect(
      resolveTier({
        ...baseVoter,
        isVip: true,
        accountAgeDays: 100,
        accurateVoteCount: 100,
      }),
    ).toBe(2);
  });
});

describe("weightForTier", () => {
  it("maps each tier to its locked weight", () => {
    expect(weightForTier(0)).toBe(1);
    expect(weightForTier(1)).toBe(10);
    expect(weightForTier(2)).toBe(1000);
    expect(weightForTier(3)).toBe(20000);
  });

  it("matches the TIER_WEIGHTS table", () => {
    expect(TIER_WEIGHTS).toEqual({
      tier0: 1,
      tier1: 10,
      tier2: 1000,
      tier3: 20000,
    });
  });
});
