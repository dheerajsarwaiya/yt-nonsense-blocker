import { env } from "@07-YT-Nonsense-blocker-extension/env/server";
import { RedisClient } from "bun";

// Single shared Redis client for the read-cache and the rate limiter. Created only
// when REDIS_URL is set; enableOfflineQueue:false makes commands reject immediately
// (rather than piling up) when Redis is down, which — combined with withRedisTimeout —
// keeps every call fail-open AND fail-fast.
export const redis = env.REDIS_URL
  ? new RedisClient(env.REDIS_URL, {
      connectionTimeout: 1000,
      enableOfflineQueue: false,
    })
  : null;

const OP_TIMEOUT_MS = 200;

// Resolves to `fallback` if the op rejects OR takes longer than OP_TIMEOUT_MS.
export function withRedisTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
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
