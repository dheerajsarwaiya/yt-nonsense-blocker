import { describe, expect, it } from "bun:test";

import { computePrevalence, visibleTags } from "./consensus";

describe("computePrevalence", () => {
  it("divides each tag's score by the video's total weighted score", () => {
    const result = computePrevalence([
      { tagType: "a", totalWeightedScore: 30, voteCount: 0 },
      { tagType: "b", totalWeightedScore: 10, voteCount: 0 },
    ]);
    expect(result).toEqual([
      { tagType: "a", prevalence: 0.75, widelyFlagged: false },
      { tagType: "b", prevalence: 0.25, widelyFlagged: false },
    ]);
  });

  it("returns an empty array for no rows", () => {
    expect(computePrevalence([])).toEqual([]);
  });

  it("returns 0 prevalence (no divide-by-zero) when total score is 0", () => {
    const result = computePrevalence([
      { tagType: "a", totalWeightedScore: 0, voteCount: 0 },
      { tagType: "b", totalWeightedScore: 0, voteCount: 0 },
    ]);
    expect(result).toEqual([
      { tagType: "a", prevalence: 0, widelyFlagged: false },
      { tagType: "b", prevalence: 0, widelyFlagged: false },
    ]);
  });
});

describe("visibleTags", () => {
  it("shows only tags with prevalence strictly greater than 0.30, sorted desc", () => {
    const result = visibleTags([
      { tagType: "low", totalWeightedScore: 20, voteCount: 0 }, // 0.20
      { tagType: "high", totalWeightedScore: 50, voteCount: 0 }, // 0.50
      { tagType: "mid", totalWeightedScore: 30, voteCount: 0 }, // 0.30 → hidden
    ]);
    expect(result).toEqual([
      { tagType: "high", prevalence: 0.5, widelyFlagged: false },
    ]);
  });

  it("hides a tag at exactly the 0.30 boundary", () => {
    const result = visibleTags([
      { tagType: "exact", totalWeightedScore: 30, voteCount: 0 },
      { tagType: "rest", totalWeightedScore: 70, voteCount: 0 },
    ]);
    expect(result.map((t) => t.tagType)).toEqual(["rest"]);
  });

  it("a single veto-weighted vote dominates a swarm of tier-0 votes", () => {
    const result = visibleTags([
      { tagType: "veto_tag", totalWeightedScore: 20000, voteCount: 1 },
      { tagType: "swarm_tag", totalWeightedScore: 40, voteCount: 40 },
    ]);
    expect(result[0]?.tagType).toBe("veto_tag");
    expect(result[0]?.prevalence).toBeGreaterThan(0.99);
  });

  it("sorts multiple visible tags by prevalence descending", () => {
    const result = visibleTags([
      { tagType: "second", totalWeightedScore: 35, voteCount: 0 }, // 0.35
      { tagType: "first", totalWeightedScore: 40, voteCount: 0 }, // 0.40
      { tagType: "hidden", totalWeightedScore: 25, voteCount: 0 }, // 0.25 → hidden
    ]);
    expect(result.map((t) => t.tagType)).toEqual(["first", "second"]);
  });
});

describe("widelyFlagged (flagged by 100+ people)", () => {
  it("is true only when voteCount is strictly greater than 100", () => {
    const rows = [
      { tagType: "over", totalWeightedScore: 50, voteCount: 101 },
      { tagType: "at", totalWeightedScore: 50, voteCount: 100 },
      { tagType: "under", totalWeightedScore: 50, voteCount: 1 },
    ];
    const byTag = Object.fromEntries(
      computePrevalence(rows).map((t) => [t.tagType, t.widelyFlagged]),
    );
    expect(byTag.over).toBe(true);
    expect(byTag.at).toBe(false);
    expect(byTag.under).toBe(false);
  });

  it("rides through visibleTags for a visible tag", () => {
    const result = visibleTags([
      { tagType: "popular", totalWeightedScore: 80, voteCount: 250 }, // 0.80, visible
      { tagType: "other", totalWeightedScore: 20, voteCount: 5 }, // 0.20, hidden
    ]);
    expect(result).toEqual([
      { tagType: "popular", prevalence: 0.8, widelyFlagged: true },
    ]);
  });
});
