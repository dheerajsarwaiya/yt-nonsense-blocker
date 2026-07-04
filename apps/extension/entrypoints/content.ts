import { startThumbnailTagger } from "../utils/thumbnails";
import {
  hasWidgetData,
  isWidgetMountedFor,
  mountWidget,
  remountWidget,
  removeWidget,
  waitForAnchor,
} from "../utils/widget";

// Monotonic token so a slow render from a previous video can't overwrite the
// current one (SPA navigation can fire faster than the API + DOM settle).
let renderGeneration = 0;

function getVideoIdFromUrl(): string | null {
  const videoId = new URLSearchParams(window.location.search).get("v");
  if (videoId && videoId.length > 0) return videoId; // /watch?v=<id>
  const shorts = window.location.pathname.match(/^\/shorts\/([\w-]+)/);
  return shorts?.[1] ?? null; // /shorts/<id>
}

// Best-effort YouTube category (e.g. "Music", "Sports", "News & Politics") used
// to pick the relevant tag group. Primary source is the genre meta tag; falls
// back to the category embedded in ytInitialPlayerResponse. Never throws.
function getVideoCategory(): string | undefined {
  const genre = document.querySelector<HTMLMetaElement>(
    'meta[itemprop="genre"]',
  );
  const fromMeta = genre?.content?.trim();
  if (fromMeta) return fromMeta;
  return getCategoryFromPlayerResponse();
}

// YouTube embeds ytInitialPlayerResponse in an inline <script>; its microformat
// carries the category. Best-effort regex extraction, fail-silent.
function getCategoryFromPlayerResponse(): string | undefined {
  try {
    for (const script of document.querySelectorAll("script")) {
      const text = script.textContent;
      if (!text || !text.includes("ytInitialPlayerResponse")) continue;
      const match = text.match(/"category":"((?:[^"\\]|\\.)*)"/);
      if (match?.[1]) return JSON.parse(`"${match[1]}"`) as string;
    }
  } catch {
    // ignore — detection is optional
  }
  return undefined;
}

async function renderWidget(): Promise<void> {
  const generation = ++renderGeneration;
  try {
    const videoId = getVideoIdFromUrl();
    if (!videoId) {
      removeWidget();
      return;
    }

    const anchor = await waitForAnchor();
    if (generation !== renderGeneration) return; // superseded by a newer nav
    if (!anchor || getVideoIdFromUrl() !== videoId) return;

    if (hasWidgetData(videoId)) {
      // Same video, our node was wiped or swiped — re-inject cached data, no refetch.
      remountWidget(anchor.element, anchor.shorts);
    } else {
      removeWidget();
      await mountWidget(anchor.element, videoId, getVideoCategory(), anchor.shorts);
    }

    // If navigation moved on while the widget was mounting, tear it down.
    if (generation !== renderGeneration || getVideoIdFromUrl() !== videoId) {
      removeWidget();
    }
  } catch {
    // Fail-silent: never throw into YouTube or log to the user's console.
    removeWidget();
  }
}

// Keep the widget present against YouTube's multi-pass / re-rendering overlays
// (especially Shorts). Cheap no-op when it's already mounted for the current video.
function ensureWidget(): void {
  const videoId = getVideoIdFromUrl();
  if (!videoId) {
    removeWidget();
    return;
  }
  if (isWidgetMountedFor(videoId)) return;
  void renderWidget();
}

export default defineContentScript({
  // Runs on every YouTube page: the watch-page widget renders only when a videoID
  // is in the URL, while the thumbnail tagger runs everywhere (feeds, search,
  // sidebar, channels).
  matches: ["*://*.youtube.com/*"],
  runAt: "document_idle",
  main() {
    void renderWidget();
    // YouTube is a SPA; watch→watch transitions fire this instead of a reload.
    document.addEventListener("yt-navigate-finish", () => {
      void renderWidget();
    });

    // YouTube renders (and re-renders) the player overlay in several passes — the
    // Shorts overlay especially rebuilds on load and on every swipe, wiping our
    // node. A debounced keep-alive re-injects it whenever it goes missing; when it's
    // already present this is a cheap no-op, so there's no API spam.
    let ensureTimer: ReturnType<typeof setTimeout> | undefined;
    new MutationObserver(() => {
      if (ensureTimer) return;
      ensureTimer = setTimeout(() => {
        ensureTimer = undefined;
        ensureWidget();
      }, 250);
    }).observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["is-active"],
    });

    // Badge thumbnails across the site with community tags (fail-silent, batched).
    startThumbnailTagger();
  },
});
