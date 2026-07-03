// Single place to update once the extension is published.
export const CHROME_STORE_URL = "https://chromewebstore.google.com/"; // TODO: real listing URL

// Tag vocabulary shown in the "What it flags" section (mirrors packages/tags).
export const COMMON_TAGS = ["Clickbait Title", "AI Slop", "Deepfake Scam"];

export const CATEGORY_TAG_GROUPS = [
  {
    category: "News · Politics · Sci-Tech",
    tags: ["Misleading Context", "AI Voice Clone", "Fabricated Event"],
  },
  {
    category: "Sports · Gaming",
    tags: ["AI Simulated Match", "Fake Highlights"],
  },
];
