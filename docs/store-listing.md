# Chrome Web Store listing — NonsenseFlag

Ready-to-paste copy for the [Developer Dashboard](https://chrome.google.com/webstore/devconsole).

## Item name

```
NonsenseFlag — context for YouTube
```

## Category

**Productivity** (best fit for a browsing utility; there's no "media literacy" category).

## Summary (short description, ≤132 chars)

```
Community-verified context on YouTube — flags AI slop, deepfakes, and misleading videos on titles and thumbnails.
```

_(112 chars.)_

## Detailed description

```
NonsenseFlag adds community-verified context to YouTube — so you can spot AI slop, deepfakes, and misleading videos before you waste your time.

Volunteers tag videos; when enough of the community agrees, a small context label appears for everyone — right under the video title, and as a badge on thumbnails in search, your home feed, and recommendations. It informs. It never hides, blocks, or downranks anything.

HOW IT WORKS
• See something off? Add a context tag, right on the page. No account needed.
• The community upvotes. Votes are weighted by trust, so a handful of bad-faith accounts can't game the result.
• Once a tag passes the community threshold, everyone sees it. Tags flagged by 100+ people are highlighted in red.

WHAT IT FLAGS
AI Slop · Deepfake Scam · Clickbait Title · AI Voice Clone · Misleading Context · Fabricated Event · AI Simulated Match · Fake Highlights

BUILT TO RESPECT YOU
• Informs, never censors — it adds a label; nothing is removed or blocked.
• Fail-silent — if anything ever goes wrong, YouTube works exactly as before.
• Uncluttered — never more than three labels on a video.
• Anonymous — no account, no email, and no tracking to read or cast a vote.
• Native — labels match YouTube's own look, in dark and light mode.

Open and community-run.
Learn more: nonsenseflag.com
Privacy: nonsenseflag.com/privacy
```

## Single purpose (required field)

```
NonsenseFlag shows community-verified context labels on YouTube — flagging AI-generated, deepfake, and misleading videos — so viewers can make informed choices. It informs; it never hides, blocks, or ranks content.
```

## Permission justifications (Privacy practices tab)

**`storage`**

```
Stores a single randomly-generated anonymous ID in the browser so a user's own votes can be recognized and the limit of two tags per video enforced. It holds no personal information.
```

**Host access — `https://api.nonsenseflag.com/*`**

```
This is the extension's own backend and the only server it contacts. It is used to fetch the community context tags for the videos on the current page and to submit the user's votes.
```

**Host access — YouTube (`*://*.youtube.com/*`, content script)**

```
The content script runs on YouTube to display context labels under video titles (watch pages) and warning badges on video thumbnails (home feed, search, sidebar, and channel pages). It reads the YouTube video IDs present on the page and injects small, non-interactive labels. It does not read personal data, form fields, or account information.
```

**Remote code**: None. All code is bundled in the package; nothing is fetched and executed at runtime.

## Data usage disclosures

Disclose honestly (this is close to how SponsorBlock discloses):

- **Data collected/transmitted:** the extension sends the **YouTube video IDs** you view to its API to look up context tags (core functionality). It stores an **anonymous random ID** locally to attribute votes.
- Check **"Web history"** (it transmits which YouTube videos you view). Do **not** check personally identifiable info, financials, health, authentication, location, personal communications, or website content.
- **Certifications (all true → check yes):**
  - I do not sell or transfer user data to third parties (outside approved use cases).
  - I do not use or transfer user data for purposes unrelated to the single purpose.
  - I do not use or transfer user data to determine creditworthiness / for lending.
- **Privacy policy URL:** `https://nonsenseflag.com/privacy`

## Assets still to supply

- Store icon 128×128 — already generated (`apps/extension/public/icon/128.png`).
- Screenshots: 1–5 at 1280×800 or 640×400 (pills under a title; red "100+" pill; thumbnail badges on a search page; the ＋ Add flags panel).
- Optional promo tile 440×280.

## After approval

Set `CHROME_STORE_URL` in `apps/web/src/components/landing/constants.ts` to the live listing URL (the "Add to Chrome" button uses it).
