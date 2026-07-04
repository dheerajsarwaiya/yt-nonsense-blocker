import { db } from "@07-YT-Nonsense-blocker-extension/db";
import {
  tagVotes,
  videoTagAggregates,
  voters,
} from "@07-YT-Nonsense-blocker-extension/db/schema/tags";
import { MAX_ACTIVE_VOTES_MESSAGE } from "@07-YT-Nonsense-blocker-extension/db/repos/votes";
import { afterEach, describe, expect, it } from "bun:test";
import { and, eq, inArray } from "drizzle-orm";
import { createHash } from "node:crypto";

import { invalidateVideoTags } from "../lib/cache";
import app from "../index";
import { apiV1 } from "./api-v1";

// --- helpers ---------------------------------------------------------------

const usedVideos = new Set<string>();
const usedVoters = new Set<string>();

// A valid 64-char hex voter id derived deterministically from a seed.
function mkVoter(seed: string): string {
  const voterId = createHash("sha256").update(seed).digest("hex");
  usedVoters.add(voterId);
  return voterId;
}

function mkVideo(id: string): string {
  usedVideos.add(id);
  return id;
}

async function submit(voterId: string, videoID: string, tagType: string) {
  usedVideos.add(videoID);
  return apiV1.request("/submitTagVote", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-User-ID": voterId },
    body: JSON.stringify({ videoID, tagType }),
  });
}

async function remove(voterId: string, videoID: string, tagType: string) {
  return apiV1.request("/removeTagVote", {
    method: "DELETE",
    headers: { "Content-Type": "application/json", "X-User-ID": voterId },
    body: JSON.stringify({ videoID, tagType }),
  });
}

async function getVideoTags(videoID: string) {
  return apiV1.request(`/getVideoTags?videoID=${videoID}`);
}

// Make a pre-existing veto voter (tier weight 20000 resolves from is_veto).
async function seedVetoVoter(seed: string): Promise<string> {
  const voterId = mkVoter(seed);
  await db
    .insert(voters)
    .values({ voterId, isVeto: true })
    .onConflictDoUpdate({ target: voters.voterId, set: { isVeto: true } });
  return voterId;
}

afterEach(async () => {
  const videoIds = [...usedVideos];
  const voterIds = [...usedVoters];
  // Clear the read-cache too, so a re-run isn't served stale entries.
  await Promise.all(videoIds.map((id) => invalidateVideoTags(id)));
  if (videoIds.length > 0) {
    await db.delete(tagVotes).where(inArray(tagVotes.videoId, videoIds));
    await db
      .delete(videoTagAggregates)
      .where(inArray(videoTagAggregates.videoId, videoIds));
  }
  if (voterIds.length > 0) {
    await db.delete(voters).where(inArray(voters.voterId, voterIds));
  }
  usedVideos.clear();
  usedVoters.clear();
});

// --- tests -----------------------------------------------------------------

describe("POST /submitTagVote — 2-vote limit", () => {
  it("rejects a 3rd distinct vote with the exact message", async () => {
    const voter = mkVoter("limit");
    const video = mkVideo("vid_limit");

    const first = await submit(voter, video, "misleading_context");
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({
      ok: true,
      myVotes: ["misleading_context"],
    });

    const second = await submit(voter, video, "ai_voice_clone");
    expect(second.status).toBe(200);
    expect(((await second.json()) as { myVotes: string[] }).myVotes).toHaveLength(
      2,
    );

    const third = await submit(voter, video, "fabricated_event");
    expect(third.status).toBe(400);
    expect(await third.json()).toEqual({ error: MAX_ACTIVE_VOTES_MESSAGE });
  });

  it("re-voting an already-held tag is idempotent (not a new vote)", async () => {
    const voter = mkVoter("idempotent");
    const video = mkVideo("vid_idem");

    await submit(voter, video, "misleading_context");
    const again = await submit(voter, video, "misleading_context");
    expect(again.status).toBe(200);
    expect(((await again.json()) as { myVotes: string[] }).myVotes).toEqual([
      "misleading_context",
    ]);
  });
});

describe("tier weights", () => {
  it("a single veto vote (20000) beats a swarm of tier-0 votes", async () => {
    const video = mkVideo("vid_veto");
    const veto = await seedVetoVoter("veto");

    // 5 anonymous tier-0 voters (weight 1 each) back a competing tag.
    for (let i = 0; i < 5; i++) {
      await submit(mkVoter(`swarm_${i}`), video, "misleading_context");
    }
    await submit(veto, video, "ai_voice_clone");

    const res = await getVideoTags(video);
    const body = (await res.json()) as {
      tags: Array<{ tagType: string; prevalence: number }>;
    };
    expect(body.tags).toHaveLength(1);
    expect(body.tags[0]?.tagType).toBe("ai_voice_clone");
    expect(body.tags[0]?.prevalence).toBeGreaterThan(0.99);
  });
});

describe("GET /getVideoTags — visibility, ordering, cap", () => {
  it("returns only tags with prevalence > 0.30, sorted descending", async () => {
    const video = mkVideo("vid_sort");
    // tagA: 5 votes, tagB: 4 votes, tagC: 1 vote → 0.50, 0.40, 0.10.
    for (let i = 0; i < 5; i++) {
      await submit(mkVoter(`a_${i}`), video, "misleading_context");
    }
    for (let i = 0; i < 4; i++) {
      await submit(mkVoter(`b_${i}`), video, "ai_voice_clone");
    }
    await submit(mkVoter("c_0"), video, "fabricated_event");

    const body = (await (await getVideoTags(video)).json()) as {
      tags: Array<{ tagType: string; prevalence: number }>;
    };
    expect(body.tags.map((t) => t.tagType)).toEqual([
      "misleading_context",
      "ai_voice_clone",
    ]);
    expect(body.tags.every((t) => t.prevalence > 0.3)).toBe(true);
  });

  it("returns an empty list for an unknown video (fail-silent)", async () => {
    const res = await getVideoTags("vid_unknown_xyz");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ tags: [] });
  });
});

describe("DELETE /removeTagVote", () => {
  it("frees a slot so the voter can cast another vote", async () => {
    const voter = mkVoter("slot");
    const video = mkVideo("vid_slot");

    await submit(voter, video, "misleading_context");
    await submit(voter, video, "ai_voice_clone");
    // Third is blocked...
    expect((await submit(voter, video, "fabricated_event")).status).toBe(400);

    // ...until a slot is freed.
    const removed = await remove(voter, video, "ai_voice_clone");
    expect(removed.status).toBe(200);
    expect(((await removed.json()) as { myVotes: string[] }).myVotes).toEqual([
      "misleading_context",
    ]);

    const third = await submit(voter, video, "fabricated_event");
    expect(third.status).toBe(200);
  });

  it("recomputes aggregates so a previously-visible tag drops out", async () => {
    const voter = mkVoter("drop");
    const video = mkVideo("vid_drop");

    await submit(voter, video, "misleading_context");
    expect(
      ((await (await getVideoTags(video)).json()) as { tags: unknown[] }).tags,
    ).toHaveLength(1);

    await remove(voter, video, "misleading_context");
    expect(await (await getVideoTags(video)).json()).toEqual({ tags: [] });
  });
});

describe("input validation (write endpoints return 400, never 5xx)", () => {
  it("rejects an unknown tag type", async () => {
    const res = await submit(mkVoter("badtag"), mkVideo("vid_badtag"), "not_a_tag");
    expect(res.status).toBe(400);
  });

  it("rejects a missing X-User-ID header", async () => {
    const res = await apiV1.request("/submitTagVote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoID: "vid_x", tagType: "misleading_context" }),
    });
    expect(res.status).toBe(400);
  });

  it("rejects a malformed body", async () => {
    const res = await apiV1.request("/submitTagVote", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-User-ID": mkVoter("mal") },
      body: "not json",
    });
    expect(res.status).toBe(400);
  });

  it("getMyVotes fails silently (200 []) without a header", async () => {
    const res = await apiV1.request("/getMyVotes?videoID=vid_x");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ myVotes: [] });
  });
});

describe("trust tiers — weight snapshotted at vote time", () => {
  async function weightOf(voterId: string, videoID: string, tagType: string) {
    const [row] = await db
      .select({ weightApplied: tagVotes.weightApplied })
      .from(tagVotes)
      .where(
        and(
          eq(tagVotes.voterId, voterId),
          eq(tagVotes.videoId, videoID),
          eq(tagVotes.tagType, tagType),
        ),
      );
    return row?.weightApplied;
  }

  it("a brand-new anonymous voter votes at Tier 0 (weight 1)", async () => {
    const voter = mkVoter("fresh");
    const video = mkVideo("vid_fresh");
    await submit(voter, video, "misleading_context");
    expect(await weightOf(voter, video, "misleading_context")).toBe(1);
  });

  it("promotes to Tier 1 (weight 10) once age > 7d AND accurate votes >= 15", async () => {
    const voter = mkVoter("promote");
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    await db
      .insert(voters)
      .values({ voterId: voter, createdAt: tenDaysAgo })
      .onConflictDoUpdate({
        target: voters.voterId,
        set: { createdAt: tenDaysAgo },
      });

    // 15 accurate votes: each solo on its own video → that tag's P_t = 1.0 (>0.30).
    // These are all cast at Tier 0 (weight 1), since promotion needs 15 first.
    for (let i = 0; i < 15; i++) {
      const video = mkVideo(`vid_prom_${i}`);
      expect((await submit(voter, video, "misleading_context")).status).toBe(200);
    }

    // The next vote, on a fresh video, now snapshots the Tier-1 weight.
    const target = mkVideo("vid_prom_final");
    await submit(voter, target, "ai_voice_clone");
    expect(await weightOf(voter, target, "ai_voice_clone")).toBe(10);
  });
});

describe("GET /getVideoTags — widelyFlagged (flagged by 100+)", () => {
  it("flags tags with >100 voters, not those at/below", async () => {
    const video = mkVideo("vid_widely");
    // Insert aggregates directly to avoid seeding 100+ real voters.
    await db.insert(videoTagAggregates).values([
      {
        videoId: video,
        tagType: "ai_voice_clone",
        totalWeightedScore: 200,
        voteCount: 150,
      },
      {
        videoId: video,
        tagType: "misleading_context",
        totalWeightedScore: 100,
        voteCount: 50,
      },
    ]);

    const body = (await (await getVideoTags(video)).json()) as {
      tags: Array<{ tagType: string; widelyFlagged: boolean }>;
    };
    const byTag = Object.fromEntries(
      body.tags.map((t) => [t.tagType, t.widelyFlagged]),
    );
    expect(byTag["ai_voice_clone"]).toBe(true);
    expect(byTag["misleading_context"]).toBe(false);
  });
});

describe("POST /getVideoTagsBatch (thumbnail badges)", () => {
  async function batch(videoIDs: string[]) {
    for (const id of videoIDs) usedVideos.add(id);
    return apiV1.request("/getVideoTagsBatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoIDs }),
    });
  }

  it("returns per-video visible tags; unknown videos map to []", async () => {
    const video = mkVideo("vid_batch_a");
    const veto = await seedVetoVoter("batch-veto");
    await submit(veto, video, "ai_voice_clone");

    const res = await batch([video, "vid_batch_unknown"]);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      results: Record<string, Array<{ tagType: string }>>;
    };
    expect(body.results[video]?.[0]?.tagType).toBe("ai_voice_clone");
    expect(body.results["vid_batch_unknown"]).toEqual([]);
  });

  it("fails silently (200 {results:{}}) over the 50-id cap", async () => {
    const ids = Array.from({ length: 51 }, (_, i) => `vid_cap_${i}`);
    const res = await batch(ids);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ results: {} });
  });

  it("fails silently on a malformed body", async () => {
    const res = await apiV1.request("/getVideoTagsBatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "not json",
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ results: {} });
  });
});

describe("dedicated /api/v1 CORS (global credentialed cors does not clobber it)", () => {
  it("serves permissive CORS headers through the full app", async () => {
    const res = await app.request("/api/v1/getVideoTags?videoID=vid_cors");
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("allows DELETE on the OPTIONS preflight", async () => {
    const res = await app.request("/api/v1/removeTagVote", {
      method: "OPTIONS",
      headers: {
        Origin: "chrome-extension://abc",
        "Access-Control-Request-Method": "DELETE",
      },
    });
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(res.headers.get("access-control-allow-methods")).toContain("DELETE");
  });
});
