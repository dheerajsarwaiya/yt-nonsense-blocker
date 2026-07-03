import type { VideoTag } from "./api";
import { labelForTag } from "./tags";

// Native-looking "context pills" injected under the video title. All styling uses
// YouTube's own CSS variables so pills match its dark/light theme automatically.

const CONTAINER_ID = "nsb-pill-container";
const STYLE_ELEMENT_ID = "nsb-pill-styles";
const TITLE_WAIT_TIMEOUT_MS = 5000;

// The <h1> video title on a watch page; we insert the pills right after it.
const TITLE_SELECTOR =
  "ytd-watch-metadata #title h1, h1.ytd-watch-metadata, #title h1.ytd-watch-metadata";

// Class-based styles (never inline style attributes — avoids page CSP issues).
const PILL_STYLES = `
  #${CONTAINER_ID} {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 8px 0 4px;
  }
  #${CONTAINER_ID} .nsb-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 11px;
    border-radius: 8px;
    font-family: "Roboto", "Arial", sans-serif;
    font-size: 1.2rem;
    line-height: 1.6rem;
    font-weight: 500;
    color: var(--yt-spec-text-primary, #0f0f0f);
    background: var(--yt-spec-badge-chip-background, var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.05)));
    cursor: default;
    user-select: none;
    animation: nsb-fade-in 220ms ease-out;
  }
  #${CONTAINER_ID} .nsb-pill__icon {
    font-size: 1.3rem;
    line-height: 1;
    opacity: 0.85;
  }
  @keyframes nsb-fade-in {
    from { opacity: 0; transform: translateY(-2px); }
    to { opacity: 1; transform: none; }
  }
`;

function ensureStylesInjected(): void {
  if (document.getElementById(STYLE_ELEMENT_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ELEMENT_ID;
  style.textContent = PILL_STYLES;
  document.head.appendChild(style);
}

function createPill(tag: VideoTag): HTMLElement {
  const pill = document.createElement("span");
  pill.className = "nsb-pill";
  pill.title = "Community-verified context (YouTube Non-Sense Blocker)";

  const icon = document.createElement("span");
  icon.className = "nsb-pill__icon";
  icon.textContent = "ⓘ"; // ⓘ

  const label = document.createElement("span");
  label.textContent = labelForTag(tag.tagType);

  pill.append(icon, label);
  return pill;
}

export function removePills(): void {
  document.getElementById(CONTAINER_ID)?.remove();
}

// Idempotent: removes any existing container, then inserts a fresh one directly
// below the title element.
export function injectPills(titleElement: HTMLElement, tags: VideoTag[]): void {
  removePills();
  ensureStylesInjected();

  const container = document.createElement("div");
  container.id = CONTAINER_ID;
  for (const tag of tags) {
    container.appendChild(createPill(tag));
  }

  titleElement.insertAdjacentElement("afterend", container);
}

export function getTitleElement(): HTMLElement | null {
  return document.querySelector<HTMLElement>(TITLE_SELECTOR);
}

// The title renders asynchronously on SPA navigation, so wait for it to appear.
export function waitForTitleElement(
  timeoutMs: number = TITLE_WAIT_TIMEOUT_MS,
): Promise<HTMLElement | null> {
  const existing = getTitleElement();
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      const element = getTitleElement();
      if (!element) return;
      observer.disconnect();
      clearTimeout(timer);
      resolve(element);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    const timer = setTimeout(() => {
      observer.disconnect();
      resolve(getTitleElement());
    }, timeoutMs);
  });
}
