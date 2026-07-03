import { describe, expect, it } from "bun:test";

import {
  COMMON_TAGS,
  isValidTag,
  TAG_TYPES,
  tagsForCategory,
} from "./dictionary";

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
  it("shows the common set on every result", () => {
    expect(COMMON_TAGS).toEqual([
      "clickbait_title",
      "generative_ai_slop",
      "deepfake_scam",
    ]);
    for (const category of ["News", "Sports", "Music", undefined]) {
      expect(tagsForCategory(category).common).toEqual([...COMMON_TAGS]);
    }
  });

  it("a News/Politics video shows the news tags + common, and NO sports tags", () => {
    const { relevant } = tagsForCategory("News & Politics");
    expect(relevant).toEqual([
      "misleading_context",
      "ai_voice_clone",
      "fabricated_event",
    ]);
    expect(relevant).not.toContain("ai_simulated_match");
    expect(relevant).not.toContain("fake_highlights");
  });

  it("a Sports video shows the sports tags + common, and NO news tags", () => {
    const { relevant } = tagsForCategory("Sports");
    expect(relevant).toEqual(["ai_simulated_match", "fake_highlights"]);
    expect(relevant).not.toContain("misleading_context");
  });

  it("resolves YouTube numeric category IDs (25 = News & Politics)", () => {
    expect(tagsForCategory("25").relevant).toContain("ai_voice_clone");
  });

  it("an Entertainment/Music video shows common only (no specific tags)", () => {
    expect(tagsForCategory("Music").relevant).toEqual([]);
    expect(tagsForCategory("Entertainment").relevant).toEqual([]);
  });

  it("a category not in our set (or missing) shows common only", () => {
    expect(tagsForCategory().relevant).toEqual([]);
    expect(tagsForCategory("Education").relevant).toEqual([]);
    expect(tagsForCategory("Underwater Basket Weaving").relevant).toEqual([]);
    // common is still present in all these cases
    expect(tagsForCategory("Education").common).toEqual([...COMMON_TAGS]);
  });

  it("relevant + common together never exceed the 8 valid tags", () => {
    const { relevant, common } = tagsForCategory();
    for (const tag of [...relevant, ...common]) {
      expect(isValidTag(tag)).toBe(true);
    }
    expect(new Set([...relevant, ...common]).size).toBe(relevant.length + common.length);
  });
});
