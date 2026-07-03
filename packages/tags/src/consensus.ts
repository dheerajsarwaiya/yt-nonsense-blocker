// Consensus math (handover §5). Pure functions over pre-aggregated rows so the
// API can serve a single indexed read (aggregation happens at write time).

// A tag is public only if its weighted prevalence is STRICTLY greater than this.
export const VISIBILITY_THRESHOLD = 0.3;

// Defensive cap — the 30% rule already bounds visible tags to <= 3.
export const MAX_VISIBLE_TAGS = 3;

export interface AggRow {
  tagType: string;
  totalWeightedScore: number;
}

export interface TagPrevalence {
  tagType: string;
  prevalence: number;
}

// P_t = V_t / V_total, where V_total is the sum of all tags' scores on the video.
export function computePrevalence(rows: AggRow[]): TagPrevalence[] {
  const totalWeightedScore = rows.reduce(
    (sum, row) => sum + row.totalWeightedScore,
    0,
  );

  if (totalWeightedScore <= 0) {
    return rows.map((row) => ({ tagType: row.tagType, prevalence: 0 }));
  }

  return rows.map((row) => ({
    tagType: row.tagType,
    prevalence: row.totalWeightedScore / totalWeightedScore,
  }));
}

// Public tags: prevalence > 0.30, sorted by prevalence desc, capped at 3.
export function visibleTags(rows: AggRow[]): TagPrevalence[] {
  return computePrevalence(rows)
    .filter((tag) => tag.prevalence > VISIBILITY_THRESHOLD)
    .sort((a, b) => b.prevalence - a.prevalence)
    .slice(0, MAX_VISIBLE_TAGS);
}
