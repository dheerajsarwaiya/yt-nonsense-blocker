# YouTube Shorts support

**Date:** 07/04/2026 · **Status:** shipped · **Commits:** `167b388` (recognize Shorts — video id + thumbnail badges), `5ba9444` (pills + Add flags on the Shorts player), `a5a2869` (keep the widget present against re-renders), `4577800` (Shorts fixes)

## Summary

Extends the whole feature set — the inline widget **and** thumbnail badges — to
YouTube Shorts. On a Shorts reel the viewer sees the same context pills, their own
`✓` votes, and the **＋ Add flags** button; Shorts thumbnails in shelves/search/channel
pages get the same corner badge as regular videos.

Shorts is the harder surface: its overlay **rebuilds on every swipe and on load**,
wiping any injected node, and its DOM uses opaque hashed class names. The feature is
built around surviving that.

## Video-id detection

Two independent parsers, both matching `/^\/shorts\/([\w-]+)/` and preferring `?v=`
when present:

- **`getVideoIdFromUrl()`** (`entrypoints/content.ts`) — used by the inline widget;
  reads `location`. `?v=<id>` first, then the `/shorts/<id>` path.
- **`videoIdFromHref()`** (`utils/thumbnails.ts`) — used by thumbnail badges; parses
  an anchor's `href` rather than `location`.

## Inline widget on the Shorts player

All in `utils/widget.ts`. The `shorts` boolean is threaded through
`mountWidget(anchor, videoId, category, shorts)` into the `WidgetContext`.

- **Anchor** (`getWidgetAnchor` → `getShortsAnchor`): the watch page anchors off the
  title `<h1>`; Shorts has no such stable node, so it anchors off the **channel-name
  landmark** `.ytReelChannelBarViewModelChannelName` inside the active reel
  (`ytd-reel-video-renderer[is-active]`), then walks up via
  `closest("[class*='ReelMetapanelViewModel']")` → `closest("[class*='ReelChannelBarViewModel']")`.
  Substring `[class*=…]` selectors are used deliberately because YouTube's Shorts class
  names are hashed.
- **Mount point** (`render`): watch page inserts the widget **after** the title
  (`insertAdjacentElement("afterend")`); Shorts **appends inside** the metapanel and
  adds the `nsb-widget--shorts` class.
- **Layout** (`.nsb-widget--shorts` CSS): the narrow overlay caps at `max-width: 340px`
  and switches the pill row from horizontal scroll to `flex-wrap: wrap`.

The pills, panel, and ＋ Add flags content are **identical** to the watch page — only
the anchor, mount method, and wrapping class differ.

## Thumbnail badges for Shorts

`THUMB_SELECTORS` (`utils/thumbnails.ts`) adds two Shorts-specific selectors alongside
the watch-page ones:

```ts
"a#thumbnail[href*='/shorts/']",
"a.shortsLockupViewModelHostEndpoint[href*='/shorts/']",
```

Each anchor's id resolves through the `/shorts/`-aware `videoIdFromHref()`, so Shorts
thumbnails get the same corner badge.

## Surviving swipes & SPA re-renders (`a5a2869`)

The overlay is destroyed and rebuilt on every swipe/load, so a one-shot injection is
not enough. Three cooperating mechanisms in `entrypoints/content.ts`:

1. **Navigation events + generation token** — `renderWidget()` runs on load and on every
   `yt-navigate-finish`; a monotonic `renderGeneration` counter discards stale renders
   when navigation outpaces the API/DOM.
2. **Keep-alive MutationObserver** — observes `document.body` with
   `attributeFilter: ["is-active"]` (a Shorts swipe flips the active reel's `is-active`),
   debounces 250 ms, then calls `ensureWidget()`: re-inject only if our node is gone.
3. **Re-inject without refetch** — `isWidgetMountedFor()` treats "node moved out of the
   **active** reel" as "needs remount" (so a swipe re-mounts). When data is already
   cached for that videoId, `remountWidget()` re-renders from `context` instead of
   hitting the API again.

`waitForAnchor()` uses its own 5 s-timeout MutationObserver to wait for the
async-rendered Shorts anchor after navigation. In-flight requests bail if a swipe
swaps the widget out mid-request.

## Key files

`apps/extension/entrypoints/content.ts` · `apps/extension/utils/widget.ts` ·
`apps/extension/utils/thumbnails.ts`

## Notes / gotchas

- **No manifest change** — the content script already matches `*://*.youtube.com/*`,
  so Shorts is covered.
- **Fragile anchors** — the Shorts anchor is derived indirectly off the channel-name
  landmark because YouTube's Shorts DOM classes are hashed; expect occasional selector
  maintenance (same posture as `THUMB_SELECTORS`).
- YouTube **recycles** thumbnail nodes; the tagger re-checks the current videoId per
  node so a recycled node can't carry a stale badge.
