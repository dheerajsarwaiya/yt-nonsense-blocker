import { API_BASE_URL } from "./config";
import { getVoterId } from "./identity";

// Fail-silent NSB API client. Every function swallows errors and returns a safe
// empty value — the extension must NEVER throw into YouTube or block playback.

export interface VideoTag {
  tagType: string;
  prevalence: number;
  // True when the tag has been flagged by 100+ people (social-proof signal shown
  // on hover). The exact count is never sent to the client.
  widelyFlagged?: boolean;
}

// Result of a write. Fail-silent (never throws), but surfaces the server's error
// message (e.g. the 2-vote limit) so the popup can show it in a toast.
export interface VoteResult {
  ok: boolean;
  myVotes: string[];
  error?: string;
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

// Batch read for thumbnails: tags for many videos at once. Fail-silent — returns
// {} on any error (the caller treats an empty object as "couldn't fetch").
export async function getVideoTagsBatch(
  videoIds: string[],
): Promise<Record<string, VideoTag[]>> {
  if (videoIds.length === 0) return {};
  try {
    const response = await fetch(apiUrl("/getVideoTagsBatch"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoIDs: videoIds }),
    });
    if (!response.ok) return {};

    const data: unknown = await response.json();
    const results = (data as { results?: unknown })?.results;
    return results && typeof results === "object"
      ? (results as Record<string, VideoTag[]>)
      : {};
  } catch {
    return {};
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

function toVoteResult(ok: boolean, data: unknown): VoteResult {
  const myVotes = (data as { myVotes?: unknown })?.myVotes;
  const error = (data as { error?: unknown })?.error;
  return {
    ok,
    myVotes: Array.isArray(myVotes) ? (myVotes as string[]) : [],
    error: typeof error === "string" ? error : undefined,
  };
}

async function writeVote(
  method: "POST" | "DELETE",
  path: string,
  videoId: string,
  tagType: string,
): Promise<VoteResult> {
  try {
    const response = await fetch(apiUrl(path), {
      method,
      headers: await authHeaders(),
      body: JSON.stringify({ videoID: videoId, tagType }),
    });
    const data: unknown = await response.json().catch(() => ({}));
    return toVoteResult(response.ok, data);
  } catch {
    return { ok: false, myVotes: [], error: "Could not reach the server." };
  }
}

export function submitTagVote(
  videoId: string,
  tagType: string,
): Promise<VoteResult> {
  return writeVote("POST", "/submitTagVote", videoId, tagType);
}

export function removeTagVote(
  videoId: string,
  tagType: string,
): Promise<VoteResult> {
  return writeVote("DELETE", "/removeTagVote", videoId, tagType);
}
