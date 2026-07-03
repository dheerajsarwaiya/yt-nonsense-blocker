import { describe, expect, it } from "bun:test";

import { isValidTag, TAG_TYPES, tagsForCategory } from "./dictionary";

describe("TAG_TYPES / isValidTag", () => {
  it("contains all 8 tags from the strict dictionary", () => {
    expect(TAG_TYPES).toHaveLength(8);
    expect(TAG_TYPES).toContain("ai_voice_clone");
    expect(TAG_TYPES).toContain("fake_highlights");
    expect(TAG_TYPES).toContain("deepfake_scam");
  });

  it("accepts a known tag and rejects an unknown one", () => {
    expect(isValidTag("misleading_context")).toBe(true);
    expect(isValidTag("not_a_real_tag")).toBe(false);
    expect(isValidTag("")).toBe(false);
  });
});

describe("tagsForCategory", () => {
  it("floats the News/SciTech group to the top for a News category", () => {
    const { top, rest } = tagsForCategory("News & Politics");
    expect(top).toEqual([
      "misleading_context",
      "ai_voice_clone",
      "fabricated_event",
    ]);
    expect(rest).not.toContain("ai_voice_clone");
    expect([...top, ...rest].sort()).toEqual([...TAG_TYPES].sort());
  });

  it("floats the Sports/Gaming group to the top for a Sports category", () => {
    const { top } = tagsForCategory("Sports");
    expect(top).toEqual([
      "ai_simulated_match",
      "fake_highlights",
      "clickbait_title",
    ]);
  });

  it("resolves YouTube numeric category IDs (25 = News & Politics)", () => {
    const { top } = tagsForCategory("25");
    expect(top).toContain("ai_voice_clone");
  });

  it("falls back to all tags (no floated group) when category is missing", () => {
    const { top, rest } = tagsForCategory();
    expect(top).toEqual([]);
    expect(rest).toEqual([...TAG_TYPES]);
  });

  it("falls back to all tags when the category is unrecognized", () => {
    const { top, rest } = tagsForCategory("Underwater Basket Weaving");
    expect(top).toEqual([]);
    expect(rest).toEqual([...TAG_TYPES]);
  });
});
