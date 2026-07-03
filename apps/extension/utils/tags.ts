// Human-readable labels for the strict tag dictionary (handover §5). Used to
// render pills; an unknown tag falls back to a title-cased version of its id.
export const TAG_LABELS: Record<string, string> = {
  misleading_context: "Misleading Context",
  ai_voice_clone: "AI Voice Clone",
  fabricated_event: "Fabricated Event",
  ai_simulated_match: "AI Simulated Match",
  fake_highlights: "Fake Highlights",
  clickbait_title: "Clickbait Title",
  generative_ai_slop: "Generative AI Slop",
  deepfake_scam: "Deepfake Scam",
};

export function labelForTag(tagType: string): string {
  const known = TAG_LABELS[tagType];
  if (known) return known;
  return tagType
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
