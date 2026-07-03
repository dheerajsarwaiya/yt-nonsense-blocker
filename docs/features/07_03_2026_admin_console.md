# Admin console — manage VIP/Veto voters & admin roles

**Date:** 07/03/2026 · **Status:** shipped · **Commit:** `5ad72e0`

## Summary

A login-gated admin console in the web app (`/admin`) to manage trusted voters
(VIP/Veto) and app admins — replacing hand-run SQL. Additive; it does not touch
the extension or the `/api/v1` flow.

## Admin roles

Better-auth had no roles, so we added a lightweight one:
- A **`role`** column on the `user` table (default `"user"`), exposed on the session
  via better-auth `additionalFields` (not settable at signup).
- **`ADMIN_EMAILS`** env allowlist bootstraps the first admin(s) before any role is
  set — then admins promote others from the UI.
- **`adminProcedure`** (tRPC) = logged-in **and** (`role === "admin"` **or** email in
  `ADMIN_EMAILS`).

## Backend (tRPC `admin` router)

- `listTrustedVoters` — voters with VIP or Veto.
- `setVoterFlags({ voterId, isVip, isVeto })` — upsert + set (pre-creates the voter).
- `listUsers` / `setUserRole` — manage who's an admin.
- `whoami` — the web app uses this to decide whether to show the Admin UI.

Repo helpers live in `packages/db/src/repos/admin.ts`.

## Web UI (`/admin`, login-gated)

- **Trusted voters** — grant/revoke VIP (1000) & Veto (20000) by voter id, plus a
  paste-a-voter-id form. A trusted user shares the `nsb_voter_id` from their
  extension's `chrome.storage.local`.
- **Admins** — list users, promote/demote. The header shows the **Admin** link only
  to admins (`whoami`).

## Usage

1. Set `ADMIN_EMAILS` in `apps/server/.env` to the email you'll register with.
2. `bun run dev:web` (port 3001) → sign up with that email → the **Admin** link appears.
3. Grant Veto to a voter id → that voter's next vote carries weight 20000.

## Key files
`packages/db/src/schema/auth.ts` (role) · `packages/auth/src/index.ts`
(additionalFields) · `packages/api/src/index.ts` (`adminProcedure`, `isAdminUser`)
· `packages/api/src/routers/admin.ts` · `packages/db/src/repos/admin.ts`
· `apps/web/src/routes/_auth/admin.tsx` · `apps/web/src/components/header.tsx`
· `packages/env/src/server.ts` (`ADMIN_EMAILS`)

## Testing
`cd apps/server && bun test` (admin.test.ts) — gating (unauth → rejected, non-admin
→ forbidden), `whoami`, and voter grant/revoke via a tRPC caller.

## Notes
- Migration `0001` adds the `role` column. Voters (extension installs) remain a
  separate identity from `user` (web accounts) — VIP/Veto are flags on voters.
