# Marketing landing page (Context HUD)

**Date:** 07/03/2026 · **Status:** shipped · **Commit:** `47bcf4f`

## Summary

The web app's home route (`/`) is now a marketing landing page that explains what
the NSB extension is and drives an install. Direction: **"Context HUD"** — dark,
product-forward. It has its own scoped visual system so it doesn't disturb the
shadcn admin/dashboard pages.

## Design

- **Scoped system** (`apps/web/src/components/landing/landing.css`): everything under
  `.nsb-landing`. Ink-navy base with an **indigo + luminous-teal** duotone,
  theme-aware (dark default). Fonts: **Bricolage Grotesque** (display) + **Geist /
  Geist Mono**, loaded via Google Fonts in `index.html`.
- **Signature**: `PillDemo` — a faithful YouTube-title fragment where the NSB context
  pills fade + rise in, mirroring the extension's real injection.
- **Sections**: Nav · Hero · Problem · How it works (real 01/02/03 sequence) · What
  it flags (the tag vocabulary) · Why trust it · Final CTA · Footer.
- Accessible floor: visible keyboard focus, `prefers-reduced-motion` respected,
  responsive to mobile.

## Routing & chrome

`__root.tsx` bypasses the dev `<Header/>` and the `h-svh` grid on `/` (via a
`useRouterState` pathname check) so the landing owns its own nav and scrolls as a
normal document. Title/OG meta + `favicon.svg` updated.

## Deploy (Vercel)

- `apps/web/vercel.json` adds an SPA fallback (`/(.*) → /index.html`) so deep links
  (`/dashboard`, `/admin`) work.
- Vercel project: **Root Directory = `apps/web`**, framework **Vite**, build
  `bun run build`, output `dist`.
- Set **`VITE_SERVER_URL`** env (the app pages' tRPC/auth client validates it at
  build; the landing itself needs no backend).
- Update **`CHROME_STORE_URL`** in `apps/web/src/components/landing/constants.ts`
  once the extension is published (the "Add to Chrome" CTA points there).

## Key files
`apps/web/src/components/landing/*` (Nav, Hero, PillDemo, Problem, HowItWorks, Tags,
Features, FinalCta, Footer, landing.css, constants.ts) · `apps/web/src/routes/index.tsx`
· `apps/web/src/routes/__root.tsx` · `apps/web/index.html` · `apps/web/public/favicon.svg`
· `apps/web/vercel.json`

## Verify
`bun run dev:web` → http://localhost:3001 — hero pills animate; responsive; dark
**and** light correct; `bun run build` succeeds → `apps/web/dist`.
