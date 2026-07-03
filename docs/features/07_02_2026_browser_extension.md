# Browser extension (WXT MV3) — on-page context pills & tagging

**Date:** 07/02/2026 · **Status:** shipped · **Commits:** `2c7ec57` (scaffold + pills), `a29c01b` (inline widget + dark fix), `0a00f0d` (your-vote pills), `48dc2e4` (help panel; popup removed), `9da595f` (single-line row)

## Summary

A fresh MV3 Chrome extension (built with [WXT](https://wxt.dev)) that injects an
inline widget under the YouTube video title: community-verified **context pills**
plus an in-page tag selector for voting. Native-looking, fail-silent, uncluttered.

## How it works

- **Identity** (`utils/identity.ts`): a 64-char SHA256 minted once and stored in
  `browser.storage.local`, sent as `X-User-ID`. No login.
- **API client** (`utils/api.ts`): fail-silent wrapper — every call returns a safe
  empty value on error, never throws into YouTube.
- **Content script** (`entrypoints/content.ts`): matches `*://*.youtube.com/watch*`,
  renders on load and on SPA `yt-navigate-finish`, with a generation guard against
  stale renders. Whole flow is wrapped fail-silent.
- **Inline widget** (`utils/widget.ts`): one row under the title —
  **community pills** (grey `ⓘ`, >30% consensus) · **your votes** (accent-blue `✓`,
  always shown, even below 30%) · **＋ Add context** (expands the native tag
  selector) · **?** (inline help panel). Everything stays on a single line.

## Notable design decisions

- **No popup.** The original browser-action popup (Phase 3) was replaced by the
  inline widget per user feedback — you tag directly on the page.
- **Dark-theme correctness.** Pills/chips **inherit YouTube's themed text color**
  (a `--yt-spec-*` variable didn't resolve at the injection point, so a hard-coded
  fallback rendered dark-on-dark); neutral translucent backgrounds + YouTube-blue
  selection read correctly in both themes.
- **Your vote in a different color.** Blue `✓` = your own vote (instant feedback);
  grey `ⓘ` = community consensus.

## Build & load

```bash
cd apps/extension && bun run build   # → .output/chrome-mv3
```
Chrome → `chrome://extensions` → Developer mode → **Load unpacked** →
`apps/extension/.output/chrome-mv3`. (On macOS the `.output` folder is hidden —
press ⌘⇧. in the file picker.) Use `bun run dev` for live-reload development.

## Config
API base URL via `WXT_API_BASE_URL` (default `http://localhost:3000`); keep
`host_permissions` in `wxt.config.ts` in sync.

## Key files
`apps/extension/entrypoints/content.ts` · `apps/extension/utils/{identity,api,widget}.ts`
· `apps/extension/wxt.config.ts`

## Verification (manual)
Seed a visible tag, open the video → pills appear; ＋ Add context → vote/deselect
inline; hit the 2-vote limit → in-panel message; stop the backend → YouTube works
normally with no console errors (fail-silent); check dark **and** light.
