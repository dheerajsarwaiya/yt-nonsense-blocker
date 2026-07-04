import { describe, expect, it } from "bun:test";

import {
  getCachedVideoTags,
  invalidateVideoTags,
  setCachedVideoTags,
} from "../lib/cache";

const sampleTags = [
  { tagType: "ai_voice_clone", prevalence: 0.75, widelyFlagged: false },
];

// Probe whether a working Redis is actually reachable (REDIS_URL set + up). The
// round-trip assertions only run when it is; everything must otherwise no-op.
async function redisAvailable(): Promise<boolean> {
  await setCachedVideoTags("cache_probe", sampleTags);
  const value = await getCachedVideoTags("cache_probe");
  await invalidateVideoTags("cache_probe");
  return value !== null;
}

describe("video-tags cache", () => {
  it("is fail-open: unknown key returns null, writes never throw", async () => {
    // Always safe regardless of whether Redis is set/reachable.
    expect(await getCachedVideoTags("nonexistent_video_id")).toBeNull();
    await setCachedVideoTags("some_video", sampleTags); // must not throw
    await invalidateVideoTags("some_video"); // must not throw
    expect(true).toBe(true);
  });

  it("round-trips and invalidates when Redis is available", async () => {
    if (!(await redisAvailable())) return; // skipped without a live Redis

    const videoId = "cache_roundtrip_vid";
    await invalidateVideoTags(videoId);
    expect(await getCachedVideoTags(videoId)).toBeNull();

    await setCachedVideoTags(videoId, sampleTags);
    expect(await getCachedVideoTags(videoId)).toEqual(sampleTags);

    await invalidateVideoTags(videoId);
    expect(await getCachedVideoTags(videoId)).toBeNull();
  });
});
