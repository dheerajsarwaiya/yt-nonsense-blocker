import { getVideoTags } from "../utils/api";
import { injectPills, removePills, waitForTitleElement } from "../utils/pills";

// Monotonic token so a slow render from a previous video can't overwrite the
// current one (SPA navigation can fire faster than the API + DOM settle).
let renderGeneration = 0;

function getVideoIdFromUrl(): string | null {
  const videoId = new URLSearchParams(window.location.search).get("v");
  return videoId && videoId.length > 0 ? videoId : null;
}

async function renderPills(): Promise<void> {
  const generation = ++renderGeneration;
  try {
    removePills();

    const videoId = getVideoIdFromUrl();
    if (!videoId) return;

    const tags = await getVideoTags(videoId);
    if (generation !== renderGeneration) return; // superseded by a newer nav
    if (tags.length === 0) return;

    const titleElement = await waitForTitleElement();
    if (generation !== renderGeneration) return;
    // Bail if navigation moved us to a different video while we waited.
    if (!titleElement || getVideoIdFromUrl() !== videoId) return;

    injectPills(titleElement, tags);
  } catch {
    // Fail-silent: never throw into YouTube or log to the user's console.
    removePills();
  }
}

export default defineContentScript({
  matches: ["*://*.youtube.com/watch*"],
  runAt: "document_idle",
  main() {
    void renderPills();
    // YouTube is a SPA; watch→watch transitions fire this instead of a reload.
    document.addEventListener("yt-navigate-finish", () => {
      void renderPills();
    });
  },
});
