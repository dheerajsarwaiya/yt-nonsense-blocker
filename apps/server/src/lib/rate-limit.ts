import { redis, withRedisTimeout } from "./redis";

// Fail-open per-IP rate limit for the public read endpoints, protecting the batch
// path from abuse/scraping. A fixed-window counter in Redis. If Redis is unset,
// unreachable, slow, or errors, requests are ALLOWED (a limiter outage must never
// lock users out).

const WINDOW_SECONDS = 60;
const MAX_PER_WINDOW = 240;

export async function isWithinRateLimit(
  ip: string | undefined,
): Promise<boolean> {
  if (!redis || !ip) return true;
  try {
    const windowIndex = Math.floor(Date.now() / 1000 / WINDOW_SECONDS);
    const key = `nsb:rl:${ip}:${windowIndex}`;

    const incr = await withRedisTimeout<unknown>(redis.send("INCR", [key]), null);
    const count = typeof incr === "number" ? incr : Number(incr);
    if (!Number.isFinite(count)) return true; // couldn't read → allow

    if (count === 1) {
      await withRedisTimeout<unknown>(
        redis.send("EXPIRE", [key, String(WINDOW_SECONDS * 2)]),
        null,
      );
    }
    return count <= MAX_PER_WINDOW;
  } catch {
    return true; // fail-open
  }
}

// Best-effort client IP from common proxy headers (Vercel/Hetzner reverse proxy).
export function clientIp(headers: {
  get: (name: string) => string | undefined | null;
}): string | undefined {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || undefined;
  return headers.get("x-real-ip") ?? undefined;
}
