import { desc, eq, or } from "drizzle-orm";

import { db } from "../index";
import { user } from "../schema/auth";
import { voters } from "../schema/tags";

// Admin-console queries: manage VIP/Veto flags on voters and admin roles on users.

export interface TrustedVoter {
  voterId: string;
  isVip: boolean;
  isVeto: boolean;
  createdAt: Date;
}

// Voters that carry an elevated weight (VIP or Veto) — the small set an admin
// manages, not every anonymous installation.
export async function listTrustedVoters(): Promise<TrustedVoter[]> {
  return db
    .select({
      voterId: voters.voterId,
      isVip: voters.isVip,
      isVeto: voters.isVeto,
      createdAt: voters.createdAt,
    })
    .from(voters)
    .where(or(eq(voters.isVip, true), eq(voters.isVeto, true)))
    .orderBy(desc(voters.createdAt));
}

// Sets a voter's flags, creating the voter row if it doesn't exist yet (so an
// admin can pre-grant trust to a voter id before that person has voted).
export async function setVoterFlags(
  voterId: string,
  flags: { isVip: boolean; isVeto: boolean },
): Promise<void> {
  await db
    .insert(voters)
    .values({ voterId, isVip: flags.isVip, isVeto: flags.isVeto })
    .onConflictDoUpdate({
      target: voters.voterId,
      set: { isVip: flags.isVip, isVeto: flags.isVeto },
    });
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: Date;
}

export async function listUsers(): Promise<AdminUser[]> {
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    })
    .from(user)
    .orderBy(desc(user.createdAt));
}

export async function setUserRole(
  userId: string,
  role: "user" | "admin",
): Promise<void> {
  await db.update(user).set({ role }).where(eq(user.id, userId));
}
