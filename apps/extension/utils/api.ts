import { API_BASE_URL } from "./config";
import { getVoterId } from "./identity";

// Fail-silent NSB API client. Every function swallows errors and returns a safe
// empty value — the extension must NEVER throw into YouTube or block playback.

export interface VideoTag {
  tagType: string;
  prevalence: number;
}

function apiUrl(path: string): string {
  return `${API_BASE_URL}/api/v1${path}`;
}

async function authHeaders(): Promise<Record<string, string>> {
  const voterId = await getVoterId();
  return { "Content-Type": "application/json", "X-User-ID": voterId };
}

// Public read: the community-visible tags for a video (>30%, ≤3, desc).
export async function getVideoTags(videoId: string): Promise<VideoTag[]> {
  try {
    const response = await fetch(
      apiUrl(`/getVideoTags?videoID=${encodeURIComponent(videoId)}`),
    );
    if (!response.ok) return [];

    const data: unknown = await response.json();
    const tags = (data as { tags?: unknown })?.tags;
    return Array.isArray(tags) ? (tags as VideoTag[]) : [];
  } catch {
    return [];
  }
}

// The caller's own active tags for a video (used by the popup in Phase 3).
export async function getMyVotes(videoId: string): Promise<string[]> {
  try {
    const response = await fetch(
      apiUrl(`/getMyVotes?videoID=${encodeURIComponent(videoId)}`),
      { headers: await authHeaders() },
    );
    if (!response.ok) return [];

    const data: unknown = await response.json();
    const myVotes = (data as { myVotes?: unknown })?.myVotes;
    return Array.isArray(myVotes) ? (myVotes as string[]) : [];
  } catch {
    return [];
  }
}
