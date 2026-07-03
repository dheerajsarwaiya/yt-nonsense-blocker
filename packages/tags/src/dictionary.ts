import { z } from "zod";

// The strict tag dictionary (handover §5), grouped by content category. Order is
// meaningful: it is the display order within each group in the popup.
export const TAG_GROUPS = {
  newsPoliticsSciTech: [
    "misleading_context",
    "ai_voice_clone",
    "fabricated_event",
  ],
  sportsGaming: ["ai_simulated_match", "fake_highlights", "clickbait_title"],
  entertainment: ["generative_ai_slop", "deepfake_scam"],
} as const;

type TagGroupKey = keyof typeof TAG_GROUPS;

// Flat list of every valid tag, in group order. This is the single source the
// API validates against and the popup renders from.
export const TAG_TYPES = [
  ...TAG_GROUPS.newsPoliticsSciTech,
  ...TAG_GROUPS.sportsGaming,
  ...TAG_GROUPS.entertainment,
] as const;

export type TagType = (typeof TAG_TYPES)[number];

// Reusable boundary validator — the server parses `tagType` through this one
// helper rather than re-checking membership ad hoc (CLEAN_CODE §13/§16a).
export const tagTypeSchema = z.enum(TAG_TYPES);

const TAG_TYPE_SET: ReadonlySet<string> = new Set(TAG_TYPES);

export function isValidTag(tag: string): boolean {
  return TAG_TYPE_SET.has(tag);
}

// YouTube Data API numeric category IDs → tag group (best-effort).
const NUMERIC_CATEGORY_GROUP: Record<string, TagGroupKey> = {
  "25": "newsPoliticsSciTech", // News & Politics
  "28": "newsPoliticsSciTech", // Science & Technology
  "17": "sportsGaming", // Sports
  "20": "sportsGaming", // Gaming
  "24": "entertainment", // Entertainment
  "10": "entertainment", // Music
  "23": "entertainment", // Comedy
  "1": "entertainment", // Film & Animation
};

// Keyword matching for human-readable category names (best-effort).
const KEYWORD_GROUPS: ReadonlyArray<{ pattern: RegExp; group: TagGroupKey }> = [
  { pattern: /news|politic|science|sci-?tech|technolog/, group: "newsPoliticsSciTech" },
  { pattern: /sport|gaming|game/, group: "sportsGaming" },
  { pattern: /entertain|music|comedy|film|movie|show/, group: "entertainment" },
];

function resolveGroup(category?: string): TagGroupKey | null {
  if (!category) return null;

  const normalized = category.trim().toLowerCase();
  if (!normalized) return null;

  const numericGroup = NUMERIC_CATEGORY_GROUP[normalized];
  if (numericGroup) return numericGroup;

  const match = KEYWORD_GROUPS.find((entry) => entry.pattern.test(normalized));
  return match ? match.group : null;
}

// Splits the dictionary into the category-relevant group (`top`) and everything
// else (`rest`). Unknown/missing category → no floated group, show all in `rest`.
export function tagsForCategory(category?: string): {
  top: string[];
  rest: string[];
} {
  const group = resolveGroup(category);
  if (!group) {
    return { top: [], rest: [...TAG_TYPES] };
  }

  const top = [...TAG_GROUPS[group]];
  const topSet: ReadonlySet<string> = new Set(top);
  const rest = TAG_TYPES.filter((tag) => !topSet.has(tag));
  return { top, rest };
}
