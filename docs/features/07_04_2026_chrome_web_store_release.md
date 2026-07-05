# Chrome Web Store release — rebrand, prod config, submission

**Date:** 07/04/2026 · **Status:** shipped (submission-ready) · **Commits:** `0cf9fef` (rebrand → NonsenseFlag), `2b1b77c` (production API config), `80f33e5` (dev→localhost / prod→api.nonsenseflag.com), `c2698d1` (submission blockers — icons, privacy page, zip), `5b26a9c` (store listing copy), `b6be6ef` (store screenshots)

## Summary

Everything needed to ship the extension to the Chrome Web Store: user-facing rebrand to
**NonsenseFlag**, a dev/prod API-URL split so store builds hit the real backend, the
manifest/icon/privacy blockers Google requires, and the listing copy.

## Rebrand → NonsenseFlag (`0cf9fef`)

**Only user-facing surfaces** were renamed. **"NSB" stays everywhere internal** — the
`@07-YT-Nonsense-blocker-extension/*` package scope, the database name, docker service
names, and the `nsb-*` CSS class prefix.

- Extension manifest name → `"NonsenseFlag — context for YouTube"` (`wxt.config.ts`),
  description rewritten around AI slop / deepfakes + `nonsenseflag.com`.
- Web landing wordmark/title/hero copy `NSB` → `NonsenseFlag` (`Nav.tsx`, `Footer.tsx`,
  `Hero.tsx`, `__root.tsx` title/`og:title`/`og:url`, `index.html` `<title>`).
- `CLAUDE.md` header updated to distinguish the NSB shorthand from the brand.

Domains: site `nonsenseflag.com` (+ `/privacy`), API `api.nonsenseflag.com`, contact
`privacy@nonsenseflag.com`.

## Dev/prod API config (`2b1b77c` → `80f33e5`)

The extension chooses its backend from a WXT-exposed env var
(`apps/extension/utils/config.ts`):

```ts
export const API_BASE_URL =
  import.meta.env.WXT_API_BASE_URL ?? "http://localhost:3000";
```

`apps/extension/.env.production` supplies `WXT_API_BASE_URL=https://api.nonsenseflag.com`,
which WXT loads **only in production mode**. `wxt.config.ts` hardcodes
`host_permissions: ["https://api.nonsenseflag.com/*"]`. The content-script fetch works
cross-origin because `/api/v1` serves CORS `*`. (`80f33e5` removed the earlier
`api-config.ts` in favor of this simpler env-var approach.)

**Build commands** (`apps/extension/package.json`):

| Script | Command | API target |
|---|---|---|
| `dev` | `wxt` | localhost (dev server) |
| `build` | `wxt build` | **prod** — loads `.env.production` → api.nonsenseflag.com |
| `build:dev` | `wxt build --mode development` | localhost |
| `zip` | `wxt zip` | packages `.output/` for submission |

## Submission blockers (`c2698d1`)

- **Icons** — source `apps/extension/assets/icon.svg` (teal ⓘ mark). Rasterized by
  `apps/extension/scripts/generate-icons.ts` (`sharp`, `bun run icons:generate`) into
  committed PNGs `apps/extension/public/icon/{16,32,48,128}.png`, wired into the manifest
  `icons` block.
- **Privacy policy** — `apps/web/src/routes/privacy.tsx`, a TanStack `/privacy` route
  served at `https://nonsenseflag.com/privacy` and linked from the landing footer. Covers
  the anonymous 64-char id in `chrome.storage.local`, the video-id data flow, no
  tracking/analytics/cookies, no selling; contact `privacy@nonsenseflag.com`.
- **Zip** — `bun run zip` (`wxt zip`) produces the submission package.

## Store listing (`5b26a9c`, `b6be6ef`)

`docs/store-listing.md` holds the item name, category (Productivity), ≤132-char summary,
full description, single-purpose statement, and the **permission justifications** Google
requires:

- `storage` — one random anonymous id to recognize your own votes + enforce the 2-tag
  limit; no personal info.
- Host `api.nonsenseflag.com/*` — the extension's own backend, the only server contacted.
- YouTube host (content script) — displays labels/badges, reads only video ids, no
  personal data.
- Remote code: **None** (all bundled). Data disclosure: transmits video ids (declare
  "Web history"), stores an anonymous id locally; no selling/transfer.

Captioned 1280×800 screenshots live in `docs/store-assets/` (`b6be6ef`).

## Key files

`apps/extension/wxt.config.ts` · `apps/extension/utils/config.ts` ·
`apps/extension/.env.production` · `apps/extension/scripts/generate-icons.ts` ·
`apps/extension/public/icon/*.png` · `apps/web/src/routes/privacy.tsx` ·
`docs/store-listing.md` · `docs/store-assets/*`

## Notes

- After approval, set `CHROME_STORE_URL` in
  `apps/web/src/components/landing/constants.ts` to the live listing URL.
