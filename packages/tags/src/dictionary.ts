import { z } from "zod";

// Tags that apply to any video, regardless of category — shown for every video
// and never repeated inside a category group.
export const COMMON_TAGS = [
  "clickbait_title",
  "generative_ai_slop",
  "deepfake_scam",
] as const;

// Category-specific tags, keyed by content group. Entertainment has none of its
// own — those concerns are covered by COMMON_TAGS.
export const CATEGORY_TAGS = {
  newsPoliticsSciTech: [
    "misleading_context",
    "ai_voice_clone",
    "fabricated_event",
  ],
  sportsGaming: ["ai_simulated_match", "fake_highlights"],
  entertainment: [],
} as const;

type TagGroupKey = keyof typeof CATEGORY_TAGS;

// Every category-specific tag, in group order.
const ALL_CATEGORY_TAGS = [
  ...CATEGORY_TAGS.newsPoliticsSciTech,
  ...CATEGORY_TAGS.sportsGaming,
  ...CATEGORY_TAGS.entertainment,
] as const;

// Flat list of every valid tag (the strict enum the API validates against).
// Unchanged set of 8 — only the grouping differs.
export const TAG_TYPES = [...ALL_CATEGORY_TAGS, ...COMMON_TAGS] as const;

export type TagType = (typeof TAG_TYPES)[number];

// Human-readable labels for the tags, co-located with the dictionary so adding a
// tag above is a compile error until you add its label here (Record<TagType> is
// exhaustive). This is the single place to define a tag and its display name.
export const TAG_LABELS: Record<TagType, string> = {
  misleading_context: "Misleading Context",
  ai_voice_clone: "AI Voice Clone",
  fabricated_event: "Fabricated Event",
  ai_simulated_match: "AI Simulated Match",
  fake_highlights: "Fake Highlights",
  clickbait_title: "Clickbait Title",
  generative_ai_slop: "Generative AI Slop",
  deepfake_scam: "Deepfake Scam",
};

// Falls back to a title-cased id for any value not in the dictionary.
export function labelForTag(tagType: string): string {
  const known = (TAG_LABELS as Record<string, string>)[tagType];
  if (known) return known;
  return tagType
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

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

// Returns the tags to offer for a video: the shared common set (always) plus the
// category-specific set. A recognized category shows its own specific tags; a
// category that isn't in our set (or wasn't detected) shows common only.
export function tagsForCategory(category?: string): {
  relevant: string[];
  common: string[];
} {
  const group = resolveGroup(category);
  const relevant = group ? [...CATEGORY_TAGS[group]] : [];
  return { relevant, common: [...COMMON_TAGS] };
}
