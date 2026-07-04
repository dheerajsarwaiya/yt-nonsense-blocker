import { startThumbnailTagger } from "../utils/thumbnails";
import { mountWidget, removeWidget, waitForTitleElement } from "../utils/widget";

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
    removeWidget();

    const videoId = getVideoIdFromUrl();
    if (!videoId) return;

    const titleElement = await waitForTitleElement();
    if (generation !== renderGeneration) return; // superseded by a newer nav
    if (!titleElement || getVideoIdFromUrl() !== videoId) return;

    await mountWidget(titleElement, videoId, getVideoCategory());

    // If navigation moved on while the widget was mounting, tear it down.
    if (generation !== renderGeneration || getVideoIdFromUrl() !== videoId) {
      removeWidget();
    }
  } catch {
    // Fail-silent: never throw into YouTube or log to the user's console.
    removeWidget();
  }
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

    // Badge thumbnails across the site with community tags (fail-silent, batched).
    startThumbnailTagger();
  },
});
