import {
  getAggregates,
  getMyVotes,
  MaxActiveVotesError,
  removeTagVote,
  submitTagVote,
} from "@07-YT-Nonsense-blocker-extension/db/repos/votes";
import { tagTypeSchema, visibleTags } from "@07-YT-Nonsense-blocker-extension/tags";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";

import {
  getCachedVideoTags,
  invalidateVideoTags,
  setCachedVideoTags,
} from "../lib/cache";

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
