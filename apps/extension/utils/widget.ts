import {
  labelForTag,
  tagsForCategory,
} from "@07-YT-Nonsense-blocker-extension/tags";

import {
  getMyVotes,
  getVideoTags,
  removeTagVote,
  submitTagVote,
  type VideoTag,
} from "./api";

// The inline on-page widget: a row of community pills with a "+ Add flags"
// button next to them, plus an expandable native tag selector for voting. All
// colors inherit YouTube's themed text color so it reads in dark and light.

const WIDGET_ID = "nsb-widget";
const STYLE_ELEMENT_ID = "nsb-widget-styles";
const TITLE_WAIT_TIMEOUT_MS = 5000;

const TITLE_SELECTOR =
  "ytd-watch-metadata #title h1, h1.ytd-watch-metadata, #title h1.ytd-watch-metadata";

// Neutral, translucent grey works on both themes; text color is inherited (never
// hard-coded) so it follows YouTube's dark/light theme. Selected chips use
// YouTube's call-to-action blue, which is legible on both.
const WIDGET_STYLES = `
  #${WIDGET_ID} {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin: 8px 0 4px;
    font-family: "Roboto", "Arial", sans-serif;
    animation: nsb-fade-in 220ms ease-out;
  }
  #${WIDGET_ID} .nsb-row {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    gap: 8px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  #${WIDGET_ID} .nsb-row::-webkit-scrollbar { display: none; }
  #${WIDGET_ID} .nsb-row > * { flex: 0 0 auto; }
  #${WIDGET_ID} .nsb-divider {
    width: 1px;
    align-self: stretch;
    min-height: 20px;
    background: rgba(128, 128, 128, 0.35);
    margin: 0 2px;
  }
  #${WIDGET_ID} .nsb-pill,
  #${WIDGET_ID} .nsb-add,
  #${WIDGET_ID} .nsb-tag {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 6px 12px;
    font-size: 1.3rem;
    line-height: 1.6rem;
    font-weight: 500;
    color: inherit;
    font-family: inherit;
    white-space: nowrap;
  }
  #${WIDGET_ID} .nsb-pill {
    border-radius: 8px;
    background: rgba(128, 128, 128, 0.16);
  }
  #${WIDGET_ID} .nsb-pill--mine {
    background: #065fd4;
    color: #fff;
  }
  /* Flagged by 100+ people — red, glanceable without hovering. Defined after
     --mine so it wins for a tag that is both yours and widely flagged. */
  #${WIDGET_ID} .nsb-pill--flagged {
    background: #d32f2f;
    color: #fff;
    border-color: transparent;
  }
  #${WIDGET_ID} .nsb-add,
  #${WIDGET_ID} .nsb-tag {
    border-radius: 999px;
    background: transparent;
    border: 1px solid rgba(128, 128, 128, 0.4);
    cursor: pointer;
    transition: background 120ms ease, border-color 120ms ease;
  }
  #${WIDGET_ID} .nsb-add:hover:not(:disabled),
  #${WIDGET_ID} .nsb-tag:hover:not(:disabled) {
    background: rgba(128, 128, 128, 0.16);
  }
  #${WIDGET_ID} .nsb-tag[aria-pressed="true"] {
    background: #065fd4;
    border-color: transparent;
    color: #fff;
  }
  #${WIDGET_ID} .nsb-tag:disabled,
  #${WIDGET_ID} .nsb-add:disabled {
    opacity: 0.6;
    cursor: default;
  }
  #${WIDGET_ID} .nsb-panel {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 14px;
    border-radius: 12px;
    background: rgba(128, 128, 128, 0.12);
    max-width: 640px;
  }
  #${WIDGET_ID} .nsb-group-title {
    font-size: 1.1rem;
    font-weight: 500;
    opacity: 0.7;
  }
  #${WIDGET_ID} .nsb-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  #${WIDGET_ID} .nsb-msg {
    font-size: 1.2rem;
    line-height: 1.5;
    opacity: 0.9;
  }
  #${WIDGET_ID} .nsb-icon { opacity: 0.85; }
  #${WIDGET_ID} .nsb-help {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    padding: 0;
    border-radius: 999px;
    background: transparent;
    border: 1px solid rgba(128, 128, 128, 0.4);
    color: inherit;
    font-family: inherit;
    font-size: 1.4rem;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    transition: background 120ms ease;
  }
  #${WIDGET_ID} .nsb-help:hover { background: rgba(128, 128, 128, 0.16); }
  #${WIDGET_ID} .nsb-help-title {
    font-size: 1.4rem;
    font-weight: 600;
  }
  #${WIDGET_ID} .nsb-help-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    font-size: 1.3rem;
    line-height: 1.5;
  }
  #${WIDGET_ID} .nsb-help-badge {
    flex: 0 0 auto;
    min-width: 34px;
    font-weight: 600;
    opacity: 0.9;
  }
  @keyframes nsb-fade-in {
    from { opacity: 0; transform: translateY(-2px); }
    to { opacity: 1; transform: none; }
  }
  /* Shorts: the metadata overlay is narrow, so wrap instead of horizontal-scroll
     and cap the width. */
  #${WIDGET_ID}.nsb-widget--shorts {
    max-width: 340px;
    margin: 8px 0 0;
  }
  #${WIDGET_ID}.nsb-widget--shorts .nsb-row {
    flex-wrap: wrap;
    overflow: visible;
  }
  /* Shorts sits on the video overlay, not in the themed page flow — so 'color:
     inherit' and the ultra-translucent neutral backings can't be trusted (they
     rendered invisible in dark mode). The overlay is over video in BOTH themes,
     so force light text with a shadow and darker, opaque-enough backings for
     guaranteed contrast against any frame — mirroring YouTube's own Shorts text. */
  #${WIDGET_ID}.nsb-widget--shorts {
    color: #fff;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7);
  }
  /* Base (non-stateful) pills only — the blue --mine and red --flagged states
     keep their own backgrounds (excluded so this later rule can't override them). */
  #${WIDGET_ID}.nsb-widget--shorts .nsb-pill:not(.nsb-pill--mine):not(.nsb-pill--flagged) {
    background: rgba(0, 0, 0, 0.55);
  }
  #${WIDGET_ID}.nsb-widget--shorts .nsb-add,
  #${WIDGET_ID}.nsb-widget--shorts .nsb-tag:not([aria-pressed="true"]),
  #${WIDGET_ID}.nsb-widget--shorts .nsb-help {
    background: rgba(0, 0, 0, 0.5);
    border-color: rgba(255, 255, 255, 0.55);
  }
  #${WIDGET_ID}.nsb-widget--shorts .nsb-add:hover:not(:disabled),
  #${WIDGET_ID}.nsb-widget--shorts .nsb-tag:not([aria-pressed="true"]):hover:not(:disabled),
  #${WIDGET_ID}.nsb-widget--shorts .nsb-help:hover {
    background: rgba(0, 0, 0, 0.7);
  }
  #${WIDGET_ID}.nsb-widget--shorts .nsb-divider {
    background: rgba(255, 255, 255, 0.45);
  }
  #${WIDGET_ID}.nsb-widget--shorts .nsb-panel {
    background: rgba(0, 0, 0, 0.72);
  }
`;

interface WidgetContext {
  videoId: string;
  category: string | undefined;
  anchor: HTMLElement;
  shorts: boolean;
  communityTags: VideoTag[];
  myVotes: Set<string>;
  panelOpen: boolean;
  helpOpen: boolean;
  busy: boolean;
  message: string | undefined;
}

let context: WidgetContext | null = null;

function ensureStylesInjected(): void {
  if (document.getElementById(STYLE_ELEMENT_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ELEMENT_ID;
  style.textContent = WIDGET_STYLES;
  document.head.appendChild(style);
}

export function removeWidget(): void {
  document.getElementById(WIDGET_ID)?.remove();
  context = null;
}

export function getTitleElement(): HTMLElement | null {
  return document.querySelector<HTMLElement>(TITLE_SELECTOR);
}

// The metadata panel of the currently-active Short (bottom-left overlay). Anchored
// off the reliable channel-name landmark, then walked up to the metapanel that
// wraps the channel bar + title, so we can append our widget below them.
function getShortsAnchor(): HTMLElement | null {
  const reel =
    document.querySelector<HTMLElement>(
      "ytd-reel-video-renderer[is-active]",
    ) ?? document.querySelector<HTMLElement>("ytd-reel-video-renderer");
  const channelName = (reel ?? document).querySelector<HTMLElement>(
    ".ytReelChannelBarViewModelChannelName",
  );
  if (!channelName) return null;
  return (
    channelName.closest<HTMLElement>("[class*='ReelMetapanelViewModel']") ??
    channelName.closest<HTMLElement>("[class*='ReelChannelBarViewModel']") ??
    channelName.parentElement
  );
}

export interface WidgetAnchor {
  element: HTMLElement;
  shorts: boolean;
}

function getWidgetAnchor(): WidgetAnchor | null {
  if (location.pathname.startsWith("/shorts/")) {
    const shortsAnchor = getShortsAnchor();
    return shortsAnchor ? { element: shortsAnchor, shorts: true } : null;
  }
  const title = getTitleElement();
  return title ? { element: title, shorts: false } : null;
}

// The anchor renders asynchronously on SPA navigation, so wait for it to appear.
export function waitForAnchor(
  timeoutMs: number = TITLE_WAIT_TIMEOUT_MS,
): Promise<WidgetAnchor | null> {
  const existing = getWidgetAnchor();
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      const anchor = getWidgetAnchor();
      if (!anchor) return;
      observer.disconnect();
      clearTimeout(timer);
      resolve(anchor);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    const timer = setTimeout(() => {
      observer.disconnect();
      resolve(getWidgetAnchor());
    }, timeoutMs);
  });
}

// --- interactions ----------------------------------------------------------

async function toggleTag(tagType: string): Promise<void> {
  if (!context || context.busy) return;
  context.busy = true;
  render();

  const videoId = context.videoId;
  const result = context.myVotes.has(tagType)
    ? await removeTagVote(videoId, tagType)
    : await submitTagVote(videoId, tagType);

  // Bail if navigation swapped the widget out while the request was in flight.
  if (!context || context.videoId !== videoId) return;

  context.busy = false;
  context.message = result.ok ? undefined : result.error;
  await refreshData();
}

function togglePanel(): void {
  if (!context) return;
  context.panelOpen = !context.panelOpen;
  if (context.panelOpen) context.helpOpen = false;
  context.message = undefined;
  render();
}

function toggleHelp(): void {
  if (!context) return;
  context.helpOpen = !context.helpOpen;
  if (context.helpOpen) context.panelOpen = false;
  render();
}

// --- rendering -------------------------------------------------------------

function divider(): HTMLElement {
  const element = document.createElement("span");
  element.className = "nsb-divider";
  return element;
}

function iconSpan(): HTMLElement {
  const icon = document.createElement("span");
  icon.className = "nsb-icon";
  icon.textContent = "ⓘ"; // ⓘ
  return icon;
}

function communityPill(tag: VideoTag): HTMLElement {
  const pill = document.createElement("span");
  // Red when 100+ people have flagged it — glanceable, plus the hover text.
  pill.className = tag.widelyFlagged ? "nsb-pill nsb-pill--flagged" : "nsb-pill";
  pill.title = tag.widelyFlagged
    ? "Flagged by 100+ people"
    : "Community-verified context";
  const label = document.createElement("span");
  label.textContent = labelForTag(tag.tagType);
  pill.append(iconSpan(), label);
  return pill;
}

// The viewer's own vote, in the accent color — always shown, even below the 30%
// community threshold, so voting gives immediate feedback.
function myVotePill(tagType: string, widelyFlagged: boolean): HTMLElement {
  const pill = document.createElement("span");
  // Red overrides the blue when 100+ people also flagged it; ✓ still marks it yours.
  pill.className = widelyFlagged
    ? "nsb-pill nsb-pill--mine nsb-pill--flagged"
    : "nsb-pill nsb-pill--mine";
  pill.title = widelyFlagged
    ? "Your vote · flagged by 100+ people"
    : "Your vote";
  const icon = document.createElement("span");
  icon.className = "nsb-icon";
  icon.textContent = "✓";
  const label = document.createElement("span");
  label.textContent = labelForTag(tagType);
  pill.append(icon, label);
  return pill;
}

function addButton(): HTMLButtonElement {
  const button = document.createElement("button");
  button.className = "nsb-add";
  button.type = "button";
  button.disabled = context?.busy ?? false;
  button.textContent = context?.panelOpen ? "✕ Close" : "＋ Add flags";
  button.addEventListener("click", () => togglePanel());
  return button;
}

function helpButton(): HTMLButtonElement {
  const button = document.createElement("button");
  button.className = "nsb-help";
  button.type = "button";
  button.textContent = "?";
  button.title = "How context tags work";
  button.setAttribute("aria-label", "How context tags work");
  button.addEventListener("click", () => toggleHelp());
  return button;
}

const HELP_ITEMS: ReadonlyArray<readonly [string, string]> = [
  [
    "ⓘ",
    "The community adds context tags to flag AI-generated or misleading videos. It's upvote-only — it informs, it never hides or blocks anything.",
  ],
  [
    "✓",
    "A blue ✓ tag is your own vote — visible to you right away.",
  ],
  [
    "30%",
    "A tag becomes a public, community-verified pill once it passes 30% of all weighted votes on the video.",
  ],
  [
    "2",
    "You can add up to 2 tags per video. Trusted voters' votes count for more.",
  ],
];

function helpPanel(): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.className = "nsb-panel";

  const title = document.createElement("div");
  title.className = "nsb-help-title";
  title.textContent = "How context tags work";
  wrapper.appendChild(title);

  for (const [badge, text] of HELP_ITEMS) {
    const item = document.createElement("div");
    item.className = "nsb-help-item";

    const badgeEl = document.createElement("span");
    badgeEl.className = "nsb-help-badge";
    badgeEl.textContent = badge;

    const textEl = document.createElement("span");
    textEl.textContent = text;

    item.append(badgeEl, textEl);
    wrapper.appendChild(item);
  }

  return wrapper;
}

function tagChip(tagType: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.className = "nsb-tag";
  button.type = "button";
  button.textContent = labelForTag(tagType);
  button.setAttribute(
    "aria-pressed",
    String(context?.myVotes.has(tagType) ?? false),
  );
  button.disabled = context?.busy ?? false;
  button.addEventListener("click", () => void toggleTag(tagType));
  return button;
}

function chipGroup(title: string, tags: string[]): HTMLElement {
  const group = document.createElement("div");

  const heading = document.createElement("div");
  heading.className = "nsb-group-title";
  heading.textContent = title;

  const chips = document.createElement("div");
  chips.className = "nsb-chips";
  for (const tag of tags) chips.appendChild(tagChip(tag));

  group.append(heading, chips);
  return group;
}

function panel(): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.className = "nsb-panel";

  // Common/popular tags first, then the category-specific group (if any).
  const { relevant, common } = tagsForCategory(context?.category);
  if (relevant.length > 0) {
    wrapper.appendChild(chipGroup("Common", common));
    wrapper.appendChild(chipGroup("Relevant to this video", relevant));
  } else {
    wrapper.appendChild(chipGroup("Tag this video (max 2)", common));
  }

  if (context?.message) {
    const message = document.createElement("div");
    message.className = "nsb-msg";
    message.textContent = context.message;
    wrapper.appendChild(message);
  }

  return wrapper;
}

function render(): void {
  if (!context) return;
  ensureStylesInjected();

  const container = document.createElement("div");
  container.id = WIDGET_ID;

  const row = document.createElement("div");
  row.className = "nsb-row";

  // One line: community consensus (grey) | your votes (blue) | Add flags.
  const myVotes = context.myVotes;
  const communityOnly = context.communityTags.filter(
    (tag) => !myVotes.has(tag.tagType),
  );
  const myTags = [...myVotes];
  // A tag you voted for can also be community-widely-flagged; surface it on your
  // own pill's hover too (your vote renders instead of the community pill).
  const widelyFlaggedTags = new Set(
    context.communityTags.filter((tag) => tag.widelyFlagged).map((t) => t.tagType),
  );

  for (const tag of communityOnly) row.appendChild(communityPill(tag));
  if (communityOnly.length > 0 && myTags.length > 0) {
    row.appendChild(divider());
  }
  for (const tagType of myTags) {
    row.appendChild(myVotePill(tagType, widelyFlaggedTags.has(tagType)));
  }
  if (communityOnly.length > 0 || myTags.length > 0) {
    row.appendChild(divider());
  }
  row.appendChild(addButton());
  row.appendChild(helpButton());
  container.appendChild(row);

  if (context.panelOpen) {
    container.appendChild(panel());
  }
  if (context.helpOpen) {
    container.appendChild(helpPanel());
  }

  document.getElementById(WIDGET_ID)?.remove();
  if (context.shorts) {
    // Append inside the Shorts metapanel, below the channel/title.
    container.classList.add("nsb-widget--shorts");
    context.anchor.appendChild(container);
  } else {
    context.anchor.insertAdjacentElement("afterend", container);
  }
}

async function refreshData(): Promise<void> {
  if (!context) return;
  const videoId = context.videoId;

  const [communityTags, myVotes] = await Promise.all([
    getVideoTags(videoId),
    getMyVotes(videoId),
  ]);
  if (!context || context.videoId !== videoId) return; // superseded

  context.communityTags = communityTags;
  context.myVotes = new Set(myVotes);
  render();
}

// Mounts the widget below `anchor` for `videoId`, fetching its data.
export async function mountWidget(
  anchor: HTMLElement,
  videoId: string,
  category: string | undefined,
  shorts = false,
): Promise<void> {
  context = {
    videoId,
    category,
    anchor,
    shorts,
    communityTags: [],
    myVotes: new Set(),
    panelOpen: false,
    helpOpen: false,
    busy: false,
    message: undefined,
  };
  await refreshData();
}

// True if the widget for `videoId` is currently in the DOM — and, on Shorts, inside
// the active reel (so swiping to a new Short counts as "needs remount").
export function isWidgetMountedFor(videoId: string): boolean {
  if (context?.videoId !== videoId) return false;
  const element = document.getElementById(WIDGET_ID);
  if (!element?.isConnected) return false;
  if (context.shorts) {
    const activeReel = document.querySelector("ytd-reel-video-renderer[is-active]");
    if (activeReel && !activeReel.contains(element)) return false;
  }
  return true;
}

// True if the widget already has fetched data for `videoId`, so we can re-inject
// (via remountWidget) without another API round-trip when YouTube wipes our node.
export function hasWidgetData(videoId: string): boolean {
  return context?.videoId === videoId;
}

// Re-inject the already-fetched widget at `anchor` — used when YouTube re-renders
// the Shorts overlay and removes our node, without re-fetching.
export function remountWidget(anchor: HTMLElement, shorts: boolean): void {
  if (!context) return;
  context.anchor = anchor;
  context.shorts = shorts;
  render();
}
