import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  real,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

// Anonymous voter identity. Named `voters` (NOT `users`) to avoid colliding with
// better-auth's `user` table. `voter_id` is a 64-char hex SHA256 minted on install.
export const voters = pgTable("voters", {
  voterId: varchar("voter_id", { length: 64 }).primaryKey(),
  isVip: boolean("is_vip").default(false).notNull(),
  isVeto: boolean("is_veto").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// One row per active upvote. `weight_applied` is the tier weight snapshotted at
// vote time (never retro-rewritten). A voter may hold at most 2 rows per video.
export const tagVotes = pgTable(
  "tag_votes",
  {
    voterId: varchar("voter_id", { length: 64 })
      .notNull()
      .references(() => voters.voterId, { onDelete: "cascade" }),
    videoId: varchar("video_id", { length: 20 }).notNull(),
    tagType: varchar("tag_type", { length: 50 }).notNull(),
    weightApplied: real("weight_applied").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.voterId, table.videoId, table.tagType] }),
  ],
);

// Denormalized per-(video, tag) rollup, recomputed at write time so `getVideoTags`
// is a single indexed read (never aggregate at read time — see CLEAN_CODE §11a).
export const videoTagAggregates = pgTable(
  "video_tag_aggregates",
  {
    videoId: varchar("video_id", { length: 20 }).notNull(),
    tagType: varchar("tag_type", { length: 50 }).notNull(),
    totalWeightedScore: real("total_weighted_score").default(0).notNull(),
    voteCount: integer("vote_count").default(0).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.videoId, table.tagType] }),
    index("video_tag_aggregates_video_id_idx").on(table.videoId),
  ],
);
