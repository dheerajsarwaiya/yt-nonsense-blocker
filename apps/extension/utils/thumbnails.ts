import { labelForTag } from "@07-YT-Nonsense-blocker-extension/tags";

import { getVideoTagsBatch, type VideoTag } from "./api";

// Tags YouTube thumbnails across the site with a compact corner badge, so you can
// spot AI slop / deepfakes before clicking. Everything is fail-silent, batched,
// cached per session, and only fetches thumbnails scrolled into view.

const STYLE_ID = "nsb-thumb-styles";
const PROCESSED_ATTR = "data-nsb-thumb"; // holds the videoId we last badged
const BADGE_ATTR = "data-nsb-badge";
const MAX_BATCH = 50;
const DEBOUNCE_MS = 350;

// Anchors that wrap a thumbnail and link to a watch page (covers video / rich-grid
// / compact / grid renderers and the newer lockup view-model). Best-effort —
// YouTube's DOM shifts, so this may need occasional updates.
const THUMB_SELECTORS = [
  "a#thumbnail[href*='watch?v=']",
  "a.yt-lockup-view-model-wiz__content-image[href*='watch?v=']",
  // Shorts thumbnails (shelves, search, channel) link to /shorts/<id>.
  "a#thumbnail[href*='/shorts/']",
  "a.shortsLockupViewModelHostEndpoint[href*='/shorts/']",
].join(",");

const BADGE_STYLES = `
  .nsb-thumb-badge {
    position: absolute;
    left: 4px;
    bottom: 4px;
    z-index: 30;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: calc(100% - 8px);
    padding: 3px 7px;
    border-radius: 7px;
    background: rgba(9, 12, 20, 0.9);
    color: #fff;
    font-family: "Roboto", "Arial", sans-serif;
    font-size: 11px;
    font-weight: 500;
    line-height: 1.3;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    pointer-events: none;
  }
  .nsb-thumb-badge__i { color: #2de1c2; }
  .nsb-thumb-badge__more { opacity: 0.75; }
  /* Red when 100+ people have flagged one of the video's tags. */
  .nsb-thumb-badge--flagged { background: rgba(198, 27, 27, 0.95); }
  .nsb-thumb-badge--flagged .nsb-thumb-badge__i { color: #fff; }
`;

// videoId -> visible tags (empty array = "known, no tags"). Session lifetime.
const tagCache = new Map<string, VideoTag[]>();
// videoId -> anchors waiting for that video's tags to arrive.
const pendingAnchors = new Map<string, Set<HTMLElement>>();
const fetchQueue = new Set<string>();
const anchorVideoId = new WeakMap<HTMLElement, string>();

let intersectionObserver: IntersectionObserver | null = null;
let mutationObserver: MutationObserver | null = null;
let scanTimer: ReturnType<typeof setTimeout> | undefined;
let flushTimer: ReturnType<typeof setTimeout> | undefined;

function ensureStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = BADGE_STYLES;
  document.head.appendChild(style);
}

function videoIdFromHref(href: string): string | null {
  try {
    const url = new URL(href, location.origin);
    const v = url.searchParams.get("v");
    if (v && v.length > 0) return v; // /watch?v=<id>
    const shorts = url.pathname.match(/^\/shorts\/([\w-]+)/);
    return shorts?.[1] ?? null; // /shorts/<id>
  } catch {
    return null;
  }
}

function removeBadge(anchor: HTMLElement): void {
  anchor.querySelector(`[${BADGE_ATTR}]`)?.remove();
}

function applyBadge(anchor: HTMLElement, tags: VideoTag[]): void {
  if (!anchor.isConnected) return;
  removeBadge(anchor);
  if (tags.length === 0) return;

  ensureStyles();
  const top = tags[0];
  if (!top) return;

  const flagged = tags.some((tag) => tag.widelyFlagged);
  const badge = document.createElement("div");
  badge.className = flagged
    ? "nsb-thumb-badge nsb-thumb-badge--flagged"
    : "nsb-thumb-badge";
  badge.setAttribute(BADGE_ATTR, "1");
  badge.title = flagged
    ? `Flagged by 100+ people · ${tags.map((t) => labelForTag(t.tagType)).join(" · ")}`
    : tags.map((tag) => labelForTag(tag.tagType)).join(" · ");

  const icon = document.createElement("span");
  icon.className = "nsb-thumb-badge__i";
  icon.textContent = "ⓘ";

  const label = document.createElement("span");
  label.textContent = labelForTag(top.tagType);
  badge.append(icon, label);

  if (tags.length > 1) {
    const more = document.createElement("span");
    more.className = "nsb-thumb-badge__more";
    more.textContent = `+${tags.length - 1}`;
    badge.appendChild(more);
  }

  if (getComputedStyle(anchor).position === "static") {
    anchor.style.position = "relative";
  }
  anchor.appendChild(badge);
}

function addPending(videoId: string, anchor: HTMLElement): void {
  const set = pendingAnchors.get(videoId) ?? new Set<HTMLElement>();
  set.add(anchor);
  pendingAnchors.set(videoId, set);
}

// Called when a registered anchor scrolls into view.
function processAnchor(anchor: HTMLElement): void {
  const videoId = anchorVideoId.get(anchor);
  if (!videoId) return;

  const cached = tagCache.get(videoId);
  if (cached) {
    applyBadge(anchor, cached);
    return;
  }
  addPending(videoId, anchor);
  fetchQueue.add(videoId);
  scheduleFlush();
}

function scheduleFlush(): void {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = undefined;
    void flush();
  }, DEBOUNCE_MS);
}

async function flush(): Promise<void> {
  const ids = [...fetchQueue].filter((id) => !tagCache.has(id));
  fetchQueue.clear();
  if (ids.length === 0) return;

  for (let i = 0; i < ids.length; i += MAX_BATCH) {
    const chunk = ids.slice(i, i + MAX_BATCH);
    const results = await getVideoTagsBatch(chunk);
    // Empty object = transient failure (server returns a key per requested id on
    // success); don't poison the cache — a later scroll will retry.
    if (Object.keys(results).length === 0) continue;

    for (const videoId of chunk) {
      const tags = results[videoId] ?? [];
      tagCache.set(videoId, tags);
      const anchors = pendingAnchors.get(videoId);
      if (!anchors) continue;
      for (const anchor of anchors) applyBadge(anchor, tags);
      pendingAnchors.delete(videoId);
    }
  }
}

function registerThumbnails(): void {
  const anchors = document.querySelectorAll<HTMLElement>(THUMB_SELECTORS);
  for (const anchor of anchors) {
    const videoId = videoIdFromHref(anchor.getAttribute("href") ?? "");
    if (!videoId) continue;
    // Skip only if we've already handled this exact video on this node (YouTube
    // recycles nodes, so re-check the current videoId, not just presence).
    if (anchor.getAttribute(PROCESSED_ATTR) === videoId) continue;

    anchor.setAttribute(PROCESSED_ATTR, videoId);
    anchorVideoId.set(anchor, videoId);
    removeBadge(anchor); // clear a stale badge from a recycled node

    const cached = tagCache.get(videoId);
    if (cached) {
      applyBadge(anchor, cached);
    } else {
      intersectionObserver?.observe(anchor);
    }
  }
}

function scheduleScan(): void {
  if (scanTimer) return;
  scanTimer = setTimeout(() => {
    scanTimer = undefined;
    registerThumbnails();
  }, DEBOUNCE_MS);
}

export function startThumbnailTagger(): void {
  try {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const anchor = entry.target as HTMLElement;
          intersectionObserver?.unobserve(anchor);
          processAnchor(anchor);
        }
      },
      { rootMargin: "200px" },
    );

    mutationObserver = new MutationObserver(() => scheduleScan());
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    registerThumbnails();
    // SPA navigation swaps the page content; re-scan for the new thumbnails.
    document.addEventListener("yt-navigate-finish", () => scheduleScan());
  } catch {
    // Fail-silent — never break YouTube.
  }
}
