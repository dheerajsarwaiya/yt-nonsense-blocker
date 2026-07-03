import type { Context } from "@07-YT-Nonsense-blocker-extension/api/context";
import { appRouter } from "@07-YT-Nonsense-blocker-extension/api/routers/index";
import { db } from "@07-YT-Nonsense-blocker-extension/db";
import { voters } from "@07-YT-Nonsense-blocker-extension/db/schema/tags";
import { afterEach, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { createHash } from "node:crypto";

// Build a tRPC caller with a fabricated session, bypassing HTTP/better-auth, to
// test the adminProcedure gating + admin router + repo end-to-end.
function callerFor(
  user: { id: string; email: string; role: string } | null,
) {
  const ctx = {
    auth: null,
    session: user ? { user, session: {} } : null,
  } as unknown as Context;
  return appRouter.createCaller(ctx);
}

const voterId = createHash("sha256").update("admin-test-voter").digest("hex");

afterEach(async () => {
  await db.delete(voters).where(eq(voters.voterId, voterId));
});

describe("admin router — gating", () => {
  it("rejects an unauthenticated caller (UNAUTHORIZED)", async () => {
    const caller = callerFor(null);
    await expect(caller.admin.listTrustedVoters()).rejects.toThrow();
  });

  it("rejects a logged-in non-admin (FORBIDDEN)", async () => {
    const caller = callerFor({
      id: "u1",
      email: "nobody@example.invalid",
      role: "user",
    });
    await expect(caller.admin.listTrustedVoters()).rejects.toThrow();
  });

  it("whoami reports non-admin for a plain user", async () => {
    const caller = callerFor({
      id: "u1",
      email: "nobody@example.invalid",
      role: "user",
    });
    expect(await caller.whoami()).toEqual({ isAdmin: false });
  });
});

describe("admin router — voter management (as admin)", () => {
  const admin = { id: "admin1", email: "admin@example.invalid", role: "admin" };

  it("whoami reports admin for a role=admin user", async () => {
    expect(await callerFor(admin).whoami()).toEqual({ isAdmin: true });
  });

  it("grants Veto and lists the voter as trusted", async () => {
    const caller = callerFor(admin);
    await caller.admin.setVoterFlags({ voterId, isVip: false, isVeto: true });

    const trusted = await caller.admin.listTrustedVoters();
    const row = trusted.find((v) => v.voterId === voterId);
    expect(row).toBeDefined();
    expect(row?.isVeto).toBe(true);
    expect(row?.isVip).toBe(false);
  });

  it("revoking (both flags false) removes it from the trusted list", async () => {
    const caller = callerFor(admin);
    await caller.admin.setVoterFlags({ voterId, isVip: true, isVeto: false });
    await caller.admin.setVoterFlags({ voterId, isVip: false, isVeto: false });

    const trusted = await caller.admin.listTrustedVoters();
    expect(trusted.find((v) => v.voterId === voterId)).toBeUndefined();
  });
});
