import { env } from "@07-YT-Nonsense-blocker-extension/env/server";
import type { TagPrevalence } from "@07-YT-Nonsense-blocker-extension/tags";
import { RedisClient } from "bun";

// Fail-open, fail-FAST read-cache for getVideoTags. Every operation is bounded by
// a short timeout and swallows errors, so an unset, unreachable, or slow Redis
// never delays or breaks the endpoint — callers just fall back to Postgres.

const CACHE_TTL_SECONDS = 300;
const OP_TIMEOUT_MS = 200;
const KEY_PREFIX = "nsb:videoTags:";

// Created only when REDIS_URL is configured. enableOfflineQueue:false makes
// commands reject immediately (instead of piling up) when Redis is down.
const client = env.REDIS_URL
  ? new RedisClient(env.REDIS_URL, {
      connectionTimeout: 1000,
      enableOfflineQueue: false,
    })
  : null;

function keyFor(videoId: string): string {
  return `${KEY_PREFIX}${videoId}`;
}

// Resolves to `fallback` if the op rejects OR takes longer than OP_TIMEOUT_MS.
function withTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), OP_TIMEOUT_MS);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

export async function getCachedVideoTags(
  videoId: string,
): Promise<TagPrevalence[] | null> {
  if (!client) return null;
  const raw = await withTimeout(client.get(keyFor(videoId)), null);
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
  if (!client) return;
  await withTimeout<unknown>(
    client.send("SET", [
      keyFor(videoId),
      JSON.stringify(tags),
      "EX",
      String(CACHE_TTL_SECONDS),
    ]),
    undefined,
  );
}

export async function invalidateVideoTags(videoId: string): Promise<void> {
  if (!client) return;
  await withTimeout<unknown>(client.del(keyFor(videoId)), undefined);
}
