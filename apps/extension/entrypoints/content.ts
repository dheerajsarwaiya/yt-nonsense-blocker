import { browser } from "wxt/browser";

import {
  isGetVideoContextMessage,
  type VideoContext,
} from "../utils/messages";
import { mountWidget, removeWidget, waitForTitleElement } from "../utils/widget";

// Monotonic token so a slow render from a previous video can't overwrite the
// current one (SPA navigation can fire faster than the API + DOM settle).
let renderGeneration = 0;

function getVideoIdFromUrl(): string | null {
  const videoId = new URLSearchParams(window.location.search).get("v");
  return videoId && videoId.length > 0 ? videoId : null;
}

// Best-effort YouTube category from the page's genre meta tag (e.g. "Music",
// "Sports", "News & Politics"). Floats the relevant tag group in the selector.
function getVideoCategory(): string | undefined {
  const genre = document.querySelector<HTMLMetaElement>(
    'meta[itemprop="genre"]',
  );
  return genre?.content || undefined;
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
  matches: ["*://*.youtube.com/watch*"],
  runAt: "document_idle",
  main() {
    void renderWidget();
    // YouTube is a SPA; watch→watch transitions fire this instead of a reload.
    document.addEventListener("yt-navigate-finish", () => {
      void renderWidget();
    });

    // Still answer the popup's request (the popup remains as a secondary path).
    browser.runtime.onMessage.addListener((message: unknown) => {
      if (!isGetVideoContextMessage(message)) return undefined;
      const context: VideoContext = {
        videoId: getVideoIdFromUrl(),
        category: getVideoCategory(),
      };
      return Promise.resolve(context);
    });
  },
});
