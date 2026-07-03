import { tagsForCategory } from "@07-YT-Nonsense-blocker-extension/tags";
import { browser } from "wxt/browser";

import {
  getMyVotes,
  removeTagVote,
  submitTagVote,
  type VoteResult,
} from "../../utils/api";
import {
  GET_VIDEO_CONTEXT,
  type VideoContext,
} from "../../utils/messages";
import { labelForTag } from "../../utils/tags";
import styleText from "./style.css?inline";

// Inject styles directly rather than relying on a linked stylesheet, which can
// fail to load in an MV3 extension popup (leaving unstyled default buttons).
const styleElement = document.createElement("style");
styleElement.textContent = styleText;
document.head.appendChild(styleElement);

const TOAST_DURATION_MS = 4000;

const appRoot = document.getElementById("app");

// --- state -----------------------------------------------------------------

let videoId: string | null = null;
let category: string | undefined;
let selectedTags = new Set<string>();
let isBusy = false;

// --- data ------------------------------------------------------------------

async function getActiveVideoContext(): Promise<VideoContext | null> {
  try {
    const [tab] = await browser.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!tab?.id) return null;
    const response = (await browser.tabs.sendMessage(tab.id, {
      type: GET_VIDEO_CONTEXT,
    })) as VideoContext | undefined;
    return response ?? null;
  } catch {
    // No content script on this tab (not a YouTube watch page).
    return null;
  }
}

async function toggleTag(tagType: string): Promise<void> {
  if (isBusy || !videoId) return;
  isBusy = true;
  render();

  const result: VoteResult = selectedTags.has(tagType)
    ? await removeTagVote(videoId, tagType)
    : await submitTagVote(videoId, tagType);

  if (result.ok) {
    selectedTags = new Set(result.myVotes);
  }
  isBusy = false;
  render();

  if (!result.ok) {
    showToast(result.error ?? "Something went wrong.");
  }
}

// --- rendering -------------------------------------------------------------

function chip(tagType: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.className = "nsb-chip";
  button.type = "button";
  button.textContent = labelForTag(tagType);
  button.setAttribute("aria-pressed", String(selectedTags.has(tagType)));
  button.disabled = isBusy;
  button.addEventListener("click", () => void toggleTag(tagType));
  return button;
}

function section(title: string, tags: string[]): HTMLElement {
  const wrapper = document.createElement("section");
  wrapper.className = "nsb-section";

  const heading = document.createElement("p");
  heading.className = "nsb-section__title";
  heading.textContent = title;

  const chips = document.createElement("div");
  chips.className = "nsb-chips";
  for (const tag of tags) chips.appendChild(chip(tag));

  wrapper.append(heading, chips);
  return wrapper;
}

function header(): HTMLElement {
  const wrapper = document.createElement("div");

  const row = document.createElement("div");
  row.className = "nsb-header";
  const icon = document.createElement("span");
  icon.textContent = "ⓘ";
  const title = document.createElement("h1");
  title.textContent = "Non-Sense Blocker";
  row.append(icon, title);

  const subtitle = document.createElement("p");
  subtitle.className = "nsb-subtitle";
  subtitle.textContent = "Tag this video with community context. Max 2 tags.";

  wrapper.append(row, subtitle);
  return wrapper;
}

function renderEmpty(): void {
  if (!appRoot) return;
  appRoot.replaceChildren(header(), emptyNotice());
}

function emptyNotice(): HTMLElement {
  const notice = document.createElement("p");
  notice.className = "nsb-empty";
  notice.textContent = "Open a YouTube video to add or remove context tags.";
  return notice;
}

function render(): void {
  if (!appRoot) return;

  const { top, rest } = tagsForCategory(category);
  const children: Node[] = [header()];

  if (top.length > 0) {
    children.push(section("Most relevant", top));
    children.push(section("Other tags", rest));
  } else {
    children.push(section("Tags", rest));
  }

  appRoot.replaceChildren(...children);
}

// --- toast -----------------------------------------------------------------

const toastElement = createToast();
let toastTimer: ReturnType<typeof setTimeout> | undefined;

function createToast(): HTMLElement {
  const el = document.createElement("div");
  el.className = "nsb-toast";
  el.setAttribute("role", "status");
  document.body.appendChild(el);
  return el;
}

function showToast(message: string): void {
  toastElement.textContent = message;
  toastElement.classList.add("nsb-toast--visible");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastElement.classList.remove("nsb-toast--visible");
  }, TOAST_DURATION_MS);
}

// --- init ------------------------------------------------------------------

async function init(): Promise<void> {
  const context = await getActiveVideoContext();
  if (!context?.videoId) {
    renderEmpty();
    return;
  }

  videoId = context.videoId;
  category = context.category;
  selectedTags = new Set(await getMyVotes(videoId));
  render();
}

void init();
