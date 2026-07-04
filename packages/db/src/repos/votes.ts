import {
  resolveTier,
  weightForTier,
  type AggRow,
} from "@07-YT-Nonsense-blocker-extension/tags";
import { and, count, eq, inArray, sql } from "drizzle-orm";

import { db } from "../index";
import { tagVotes, videoTagAggregates, voters } from "../schema/tags";

export type Voter = typeof voters.$inferSelect;

// A drizzle transaction handle (same shape passed to db.transaction's callback).
type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Handover §5: at most 2 active votes per (voter, video).
export const MAX_ACTIVE_VOTES_PER_VIDEO = 2;

// Exact user-facing message required by handover §6.4 for the 3rd-vote rejection.
export const MAX_ACTIVE_VOTES_MESSAGE =
  "You have reached the maximum allowance of 2 active tags for this video. Please deselect a tag first.";

// Prevalence threshold above which a tag is "accurate" (handover §5).
const VISIBILITY_THRESHOLD = 0.3;

const MS_PER_DAY = 1000 * 60 * 60 * 24;

// Thrown by submitTagVote when the voter already holds 2 active votes; the route
// maps this to a 400 with MAX_ACTIVE_VOTES_MESSAGE.
export class MaxActiveVotesError extends Error {
  constructor() {
    super(MAX_ACTIVE_VOTES_MESSAGE);
    this.name = "MaxActiveVotesError";
  }
}

export async function getVoter(voterId: string): Promise<Voter | null> {
  const [voter] = await db
    .select()
    .from(voters)
    .where(eq(voters.voterId, voterId))
    .limit(1);
  return voter ?? null;
}

// Insert the voter if absent (records created_at), then return the row. The
// conflict target is the voter_id primary key, so this is a safe no-op on repeat.
export async function upsertVoter(voterId: string): Promise<Voter> {
  await db.insert(voters).values({ voterId }).onConflictDoNothing();
  const voter = await getVoter(voterId);
  if (!voter) {
    // Unreachable: the row exists after the upsert above.
    throw new Error(`Failed to upsert voter ${voterId}`);
  }
  return voter;
}

export async function countActiveVotes(
  voterId: string,
  videoId: string,
): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(tagVotes)
    .where(and(eq(tagVotes.voterId, voterId), eq(tagVotes.videoId, videoId)));
  return row?.value ?? 0;
}

// Counts the voter's votes that currently sit on a tag whose prevalence P_t > 0.30.
// Runs only at vote time (a low-frequency write path), so a query is acceptable.
export async function countAccurateVotes(voterId: string): Promise<number> {
  const result = await db.execute<{ count: number }>(sql`
    SELECT COUNT(*)::int AS count
    FROM ${tagVotes} tv
    JOIN ${videoTagAggregates} agg
      ON agg.video_id = tv.video_id AND agg.tag_type = tv.tag_type
    JOIN (
      SELECT video_id, SUM(total_weighted_score) AS total
      FROM ${videoTagAggregates}
      GROUP BY video_id
    ) tot ON tot.video_id = tv.video_id
    WHERE tv.voter_id = ${voterId}
      AND tot.total > 0
      AND agg.total_weighted_score / tot.total > ${VISIBILITY_THRESHOLD}
  `);
  return result.rows[0]?.count ?? 0;
}

export async function getMyVotes(
  voterId: string,
  videoId: string,
): Promise<string[]> {
  const rows = await db
    .select({ tagType: tagVotes.tagType })
    .from(tagVotes)
    .where(and(eq(tagVotes.voterId, voterId), eq(tagVotes.videoId, videoId)));
  return rows.map((row) => row.tagType);
}

// Backs getVideoTags — a single indexed read on video_tag_aggregates.
export async function getAggregates(videoId: string): Promise<AggRow[]> {
  return db
    .select({
      tagType: videoTagAggregates.tagType,
      totalWeightedScore: videoTagAggregates.totalWeightedScore,
      voteCount: videoTagAggregates.voteCount,
    })
    .from(videoTagAggregates)
    .where(eq(videoTagAggregates.videoId, videoId));
}

// Backs getVideoTagsBatch — one indexed `IN (...)` read, grouped by video.
export async function getAggregatesForVideos(
  videoIds: string[],
): Promise<Map<string, AggRow[]>> {
  const grouped = new Map<string, AggRow[]>();
  if (videoIds.length === 0) return grouped;

  const rows = await db
    .select({
      videoId: videoTagAggregates.videoId,
      tagType: videoTagAggregates.tagType,
      totalWeightedScore: videoTagAggregates.totalWeightedScore,
      voteCount: videoTagAggregates.voteCount,
    })
    .from(videoTagAggregates)
    .where(inArray(videoTagAggregates.videoId, videoIds));

  for (const row of rows) {
    const list = grouped.get(row.videoId) ?? [];
    list.push({
      tagType: row.tagType,
      totalWeightedScore: row.totalWeightedScore,
      voteCount: row.voteCount,
    });
    grouped.set(row.videoId, list);
  }
  return grouped;
}

async function insertVote(
  tx: DbTransaction,
  voterId: string,
  videoId: string,
  tagType: string,
  weightApplied: number,
): Promise<void> {
  await tx
    .insert(tagVotes)
    .values({ voterId, videoId, tagType, weightApplied })
    .onConflictDoUpdate({
      target: [tagVotes.voterId, tagVotes.videoId, tagVotes.tagType],
      set: { weightApplied },
    });
}

async function deleteVote(
  tx: DbTransaction,
  voterId: string,
  videoId: string,
  tagType: string,
): Promise<void> {
  await tx
    .delete(tagVotes)
    .where(
      and(
        eq(tagVotes.voterId, voterId),
        eq(tagVotes.videoId, videoId),
        eq(tagVotes.tagType, tagType),
      ),
    );
}

// Recomputes every aggregate row for a video from scratch off tag_votes — a full
// rebuild (delete + grouped insert), no per-row loop (CLEAN_CODE §11b). A tag that
// lost all its votes simply gets no row, so it drops out of the results.
export async function recomputeAggregates(
  tx: DbTransaction,
  videoId: string,
): Promise<void> {
  await tx
    .delete(videoTagAggregates)
    .where(eq(videoTagAggregates.videoId, videoId));

  await tx.execute(sql`
    INSERT INTO ${videoTagAggregates}
      (video_id, tag_type, total_weighted_score, vote_count, updated_at)
    SELECT video_id, tag_type, SUM(weight_applied), COUNT(*), now()
    FROM ${tagVotes}
    WHERE video_id = ${videoId}
    GROUP BY video_id, tag_type
  `);
}

function daysSince(date: Date): number {
  return (Date.now() - date.getTime()) / MS_PER_DAY;
}

// Casts a vote: resolves the voter's tier weight (snapshotted), enforces the
// 2-vote limit, then writes the vote + recomputes aggregates in one transaction.
// Re-voting an already-held tag is idempotent. Returns the voter's current tags.
export async function submitTagVote(
  voterId: string,
  videoId: string,
  tagType: string,
): Promise<string[]> {
  const voter = await upsertVoter(voterId);
  const existingVotes = await getMyVotes(voterId, videoId);

  if (existingVotes.includes(tagType)) {
    return existingVotes;
  }
  if (existingVotes.length >= MAX_ACTIVE_VOTES_PER_VIDEO) {
    throw new MaxActiveVotesError();
  }

  const accurateVoteCount = await countAccurateVotes(voterId);
  const tier = resolveTier({
    isVip: voter.isVip,
    isVeto: voter.isVeto,
    accountAgeDays: daysSince(voter.createdAt),
    accurateVoteCount,
  });
  const weightApplied = weightForTier(tier);

  await db.transaction(async (tx) => {
    await insertVote(tx, voterId, videoId, tagType, weightApplied);
    await recomputeAggregates(tx, videoId);
  });

  return getMyVotes(voterId, videoId);
}

// Removes a vote and recomputes aggregates in one transaction, freeing a slot.
export async function removeTagVote(
  voterId: string,
  videoId: string,
  tagType: string,
): Promise<string[]> {
  await db.transaction(async (tx) => {
    await deleteVote(tx, voterId, videoId, tagType);
    await recomputeAggregates(tx, videoId);
  });

  return getMyVotes(voterId, videoId);
}
