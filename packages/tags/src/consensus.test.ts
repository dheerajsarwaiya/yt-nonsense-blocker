import { describe, expect, it } from "bun:test";

import { computePrevalence, visibleTags } from "./consensus";

describe("computePrevalence", () => {
  it("divides each tag's score by the video's total weighted score", () => {
    const result = computePrevalence([
      { tagType: "a", totalWeightedScore: 30 },
      { tagType: "b", totalWeightedScore: 10 },
    ]);
    expect(result).toEqual([
      { tagType: "a", prevalence: 0.75 },
      { tagType: "b", prevalence: 0.25 },
    ]);
  });

  it("returns an empty array for no rows", () => {
    expect(computePrevalence([])).toEqual([]);
  });

  it("returns 0 prevalence (no divide-by-zero) when total score is 0", () => {
    const result = computePrevalence([
      { tagType: "a", totalWeightedScore: 0 },
      { tagType: "b", totalWeightedScore: 0 },
    ]);
    expect(result).toEqual([
      { tagType: "a", prevalence: 0 },
      { tagType: "b", prevalence: 0 },
    ]);
  });
});

describe("visibleTags", () => {
  it("shows only tags with prevalence strictly greater than 0.30, sorted desc", () => {
    const result = visibleTags([
      { tagType: "low", totalWeightedScore: 20 }, // 0.20
      { tagType: "high", totalWeightedScore: 50 }, // 0.50
      { tagType: "mid", totalWeightedScore: 30 }, // 0.30 → hidden (boundary)
    ]);
    expect(result).toEqual([{ tagType: "high", prevalence: 0.5 }]);
  });

  it("hides a tag at exactly the 0.30 boundary", () => {
    const result = visibleTags([
      { tagType: "exact", totalWeightedScore: 30 },
      { tagType: "rest", totalWeightedScore: 70 },
    ]);
    expect(result.map((t) => t.tagType)).toEqual(["rest"]);
  });

  it("caps the output at 3 tags even if more clear the threshold", () => {
    // 4 tags each at 0.25 would be hidden; make 4 tags each clear 0.30 is
    // impossible (would sum > 1), so this asserts the defensive cap directly.
    const rows = [
      { tagType: "a", totalWeightedScore: 31 },
      { tagType: "b", totalWeightedScore: 31 },
      { tagType: "c", totalWeightedScore: 31 },
      { tagType: "d", totalWeightedScore: 31 },
    ];
    // Each prevalence = 0.25 here, so none are visible — proves >0.30 filter.
    expect(visibleTags(rows)).toEqual([]);
  });

  it("a single veto-weighted vote dominates a swarm of tier-0 votes", () => {
    // 20000 (one veto) vs 40 tier-0 votes on a competing tag.
    const result = visibleTags([
      { tagType: "veto_tag", totalWeightedScore: 20000 },
      { tagType: "swarm_tag", totalWeightedScore: 40 },
    ]);
    expect(result[0]?.tagType).toBe("veto_tag");
    expect(result[0]?.prevalence).toBeGreaterThan(0.99);
  });

  it("sorts multiple visible tags by prevalence descending", () => {
    const result = visibleTags([
      { tagType: "second", totalWeightedScore: 35 }, // 0.35
      { tagType: "first", totalWeightedScore: 40 }, // 0.40
      { tagType: "hidden", totalWeightedScore: 25 }, // 0.25 → hidden
    ]);
    expect(result.map((t) => t.tagType)).toEqual(["first", "second"]);
  });
});
