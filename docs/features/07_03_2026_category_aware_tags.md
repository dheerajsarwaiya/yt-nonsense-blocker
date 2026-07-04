# Category-aware tag sets

**Date:** 07/03/2026 · **Status:** shipped · **Commits:** `74602e1` (common + relevant), `1f8a2b8` (unmapped → common only), `4211b11` (single source of truth)

## Summary

The **＋ Add flags** selector adapts to the video's category: it always shows a
shared **common** set, plus a **category-specific** set for recognized categories,
and hides irrelevant tags. A politics video no longer offers sports tags.

## Behavior

| Detected category                        | Tags offered         |
| ---------------------------------------- | -------------------- |
| News / Politics / Sci-Tech               | Common + news tags   |
| Sports / Gaming                          | Common + sports tags |
| Entertainment / Music / Comedy           | Common only          |
| **Anything else** (Education, Travel, …) | **Common only**      |
| Not detected                             | Common only          |

Order: **common/popular first**, then the category-specific group. Common tags
(`clickbait_title`, `generative_ai_slop`, `deepfake_scam`) are shared and never
repeated per category.

## How it works

- **Detection** (`apps/extension/entrypoints/content.ts` → `getVideoCategory`):
  primary source is the `<meta itemprop="genre">` tag; falls back to the category
  embedded in `ytInitialPlayerResponse`. Fail-silent.
- **Grouping** (`packages/tags/src/dictionary.ts`): `tagsForCategory(category)`
  returns `{ relevant, common }`. `resolveGroup` maps category names + YouTube
  numeric category IDs to a group; unrecognized → `null` → relevant is empty.
- **Rendering** (`apps/extension/utils/widget.ts` → `panel`): renders the common
  group first, then the relevant group when non-empty.

## Single source of truth for tags

Tags **and their labels** live in one file: `packages/tags/src/dictionary.ts`.

- Add a tag id to `COMMON_TAGS` or a `CATEGORY_TAGS` group → it flows automatically
  into `TAG_TYPES` (the API's `tagTypeSchema`) and the extension's selector.
- `TAG_LABELS` is typed `Record<TagType, string>`, so adding a tag is a **compile
  error until its label is added right beside it** — no drift.
- No DB/migration change (tag_type is `varchar(50)`); no server code change.

## Key files

`packages/tags/src/dictionary.ts` · `apps/extension/utils/widget.ts` ·
`apps/extension/entrypoints/content.ts`

## Testing

`cd packages/tags && bun test` — politics → news + common (no sports); sports →
sports + common; music/unknown → common only; every result includes the 3 common tags.
