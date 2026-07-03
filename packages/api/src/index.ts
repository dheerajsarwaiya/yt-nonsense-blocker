import { env } from "@07-YT-Nonsense-blocker-extension/env/server";
import { initTRPC, TRPCError } from "@trpc/server";

import type { Context } from "./context";

export const t = initTRPC.context<Context>().create();

// Emails always treated as admins — bootstraps the first admin before any
// user.role is set (then admins can promote others from the console).
const adminEmails = (env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

export function isAdminUser(user: {
  email?: string | null;
  role?: string | null;
}): boolean {
  if (user.role === "admin") return true;
  const email = user.email?.toLowerCase();
  return email ? adminEmails.includes(email) : false;
}

export const router = t.router;

export const publicProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Authentication required",
      cause: "No session",
    });
  }
  return next({
    ctx: {
      ...ctx,
      session: ctx.session,
    },
  });
});

// Logged-in AND an admin (by role or the ADMIN_EMAILS allowlist).
export const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (!isAdminUser(ctx.session.user)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Admin access required",
    });
  }
  return next({ ctx });
});
