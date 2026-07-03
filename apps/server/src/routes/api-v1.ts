import {
  getAggregates,
  getAggregatesForVideos,
  getMyVotes,
  MaxActiveVotesError,
  removeTagVote,
  submitTagVote,
} from "@07-YT-Nonsense-blocker-extension/db/repos/votes";
import {
  tagTypeSchema,
  visibleTags,
  type TagPrevalence,
} from "@07-YT-Nonsense-blocker-extension/tags";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";

import {
  getCachedVideoTags,
  getCachedVideoTagsBatch,
  invalidateVideoTags,
  setCachedVideoTags,
  setCachedVideoTagsBatch,
} from "../lib/cache";
import { clientIp, isWithinRateLimit } from "../lib/rate-limit";

// Cap per batch request — bounds the DB `IN (...)` and the response size.
const MAX_BATCH_VIDEO_IDS = 50;

const batchBodySchema = z.object({
  videoIDs: z.array(z.string().min(1).max(20)).max(MAX_BATCH_VIDEO_IDS),
});

// A voter id is the 64-char hex SHA256 minted by the extension on install.
const VOTER_ID_PATTERN = /^[0-9a-f]{64}$/i;

// videoID is a YouTube video id (max 20 to match the schema column).
const voteBodySchema = z.object({
  videoID: z.string().min(1).max(20),
  tagType: tagTypeSchema,
});

function getVoterId(c: {
  req: { header: (name: string) => string | undefined };
}): string | null {
  const voterId = c.req.header("X-User-ID");
  if (!voterId || !VOTER_ID_PATTERN.test(voterId)) return null;
  return voterId;
}

export const apiV1 = new Hono();

// Dedicated permissive CORS for the extension, which calls from a
// chrome-extension:// origin with no cookies. Mounted before the global `/*`
// cors in index.ts so this router terminates the request first (the global,
// credentialed cors never runs for /api/v1). Do not fold this into the global cors.
apiV1.use(
  "*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "X-User-ID"],
    credentials: false,
  }),
);

// Public read: visible tags for a video. Fail-silent — never 5xx (handover §6.4).
apiV1.get("/getVideoTags", async (c) => {
  try {
    if (!(await isWithinRateLimit(clientIp(c.req.raw.headers)))) {
      return c.json({ tags: [] });
    }
    const videoId = c.req.query("videoID");
    if (!videoId) return c.json({ tags: [] });

    const cached = await getCachedVideoTags(videoId);
    if (cached) return c.json({ tags: cached });

    const tags = visibleTags(await getAggregates(videoId));
    await setCachedVideoTags(videoId, tags);
    return c.json({ tags });
  } catch {
    return c.json({ tags: [] });
  }
});

// Public batch read for thumbnails: visible tags for up to 50 videos at once.
// Redis MGET for hits; one indexed DB query for misses; cache misses (incl.
// empties). Fail-silent — never 5xx.
apiV1.post("/getVideoTagsBatch", async (c) => {
  try {
    if (!(await isWithinRateLimit(clientIp(c.req.raw.headers)))) {
      return c.json({ results: {} });
    }

    const parsed = batchBodySchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) return c.json({ results: {} });

    // De-dupe while preserving the cap.
    const videoIds = [...new Set(parsed.data.videoIDs)];
    const results: Record<string, TagPrevalence[]> = {};

    const { hits, misses } = await getCachedVideoTagsBatch(videoIds);
    for (const [videoId, tags] of hits) results[videoId] = tags;

    if (misses.length > 0) {
      const aggregates = await getAggregatesForVideos(misses);
      const toCache = new Map<string, TagPrevalence[]>();
      for (const videoId of misses) {
        const tags = visibleTags(aggregates.get(videoId) ?? []);
        results[videoId] = tags;
        toCache.set(videoId, tags); // cache empties too
      }
      await setCachedVideoTagsBatch(toCache);
    }

    return c.json({ results });
  } catch {
    return c.json({ results: {} });
  }
});

// The caller's own active tags for a video. Fail-silent — returns [] on error.
apiV1.get("/getMyVotes", async (c) => {
  try {
    const voterId = getVoterId(c);
    const videoId = c.req.query("videoID");
    if (!voterId || !videoId) return c.json({ myVotes: [] });

    return c.json({ myVotes: await getMyVotes(voterId, videoId) });
  } catch {
    return c.json({ myVotes: [] });
  }
});

// Cast a vote. Write endpoints return 400 (never 5xx) on bad input or fault.
apiV1.post("/submitTagVote", async (c) => {
  const voterId = getVoterId(c);
  if (!voterId) {
    return c.json({ error: "Missing or invalid X-User-ID header" }, 400);
  }

  const parsed = voteBodySchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid videoID or tagType" }, 400);
  }

  try {
    const myVotes = await submitTagVote(
      voterId,
      parsed.data.videoID,
      parsed.data.tagType,
    );
    await invalidateVideoTags(parsed.data.videoID);
    return c.json({ ok: true, myVotes });
  } catch (error) {
    if (error instanceof MaxActiveVotesError) {
      return c.json({ error: error.message }, 400);
    }
    return c.json({ error: "Unable to submit vote" }, 400);
  }
});

// Remove a vote, freeing a slot. Returns 400 (never 5xx) on bad input or fault.
apiV1.delete("/removeTagVote", async (c) => {
  const voterId = getVoterId(c);
  if (!voterId) {
    return c.json({ error: "Missing or invalid X-User-ID header" }, 400);
  }

  const parsed = voteBodySchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid videoID or tagType" }, 400);
  }

  try {
    const myVotes = await removeTagVote(
      voterId,
      parsed.data.videoID,
      parsed.data.tagType,
    );
    await invalidateVideoTags(parsed.data.videoID);
    return c.json({ ok: true, myVotes });
  } catch {
    return c.json({ error: "Unable to remove vote" }, 400);
  }
});
