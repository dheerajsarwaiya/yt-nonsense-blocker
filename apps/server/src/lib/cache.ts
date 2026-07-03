import type { TagPrevalence } from "@07-YT-Nonsense-blocker-extension/tags";

import { redis, withRedisTimeout } from "./redis";

// Fail-open, fail-fast read-cache for getVideoTags. Every operation swallows
// errors and is bounded by withRedisTimeout, so an unset/down/slow Redis never
// delays or breaks the endpoint — callers just fall back to Postgres.

const CACHE_TTL_SECONDS = 300;
const KEY_PREFIX = "nsb:videoTags:";

function keyFor(videoId: string): string {
  return `${KEY_PREFIX}${videoId}`;
}

export async function getCachedVideoTags(
  videoId: string,
): Promise<TagPrevalence[] | null> {
  if (!redis) return null;
  const raw = await withRedisTimeout(redis.get(keyFor(videoId)), null);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as TagPrevalence[];
  } catch {
    return null;
  }
}

export async function setCachedVideoTags(
  videoId: string,
  tags: TagPrevalence[],
): Promise<void> {
  if (!redis) return;
  await withRedisTimeout<unknown>(
    redis.send("SET", [
      keyFor(videoId),
      JSON.stringify(tags),
      "EX",
      String(CACHE_TTL_SECONDS),
    ]),
    undefined,
  );
}

export async function invalidateVideoTags(videoId: string): Promise<void> {
  if (!redis) return;
  await withRedisTimeout<unknown>(redis.del(keyFor(videoId)), undefined);
}

// Batch read via MGET. Returns cache hits + the video ids that missed (to fetch
// from the DB). Fail-open: on any error/timeout every id is treated as a miss.
export async function getCachedVideoTagsBatch(videoIds: string[]): Promise<{
  hits: Map<string, TagPrevalence[]>;
  misses: string[];
}> {
  const hits = new Map<string, TagPrevalence[]>();
  if (!redis || videoIds.length === 0) {
    return { hits, misses: [...videoIds] };
  }

  const raw = await withRedisTimeout<unknown>(
    redis.send("MGET", videoIds.map(keyFor)),
    null,
  );
  const values = Array.isArray(raw) ? (raw as unknown[]) : [];

  const misses: string[] = [];
  videoIds.forEach((videoId, index) => {
    const value = values[index];
    if (typeof value !== "string") {
      misses.push(videoId);
      return;
    }
    try {
      hits.set(videoId, JSON.parse(value) as TagPrevalence[]);
    } catch {
      misses.push(videoId);
    }
  });
  return { hits, misses };
}

// Best-effort batch write (each entry TTL'd and fail-open via setCachedVideoTags).
export async function setCachedVideoTagsBatch(
  entries: Map<string, TagPrevalence[]>,
): Promise<void> {
  if (!redis || entries.size === 0) return;
  await Promise.all(
    [...entries].map(([videoId, tags]) => setCachedVideoTags(videoId, tags)),
  );
}
