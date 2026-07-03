// Message contract between the popup and the content script. The popup asks the
// active tab's content script for the current video id and detected category
// (the content script is the only context that can read the YouTube page).

export const GET_VIDEO_CONTEXT = "nsb:getVideoContext";

export interface VideoContext {
  videoId: string | null;
  category?: string;
}

export function isGetVideoContextMessage(message: unknown): boolean {
  return (
    typeof message === "object" &&
    message !== null &&
    (message as { type?: unknown }).type === GET_VIDEO_CONTEXT
  );
}
