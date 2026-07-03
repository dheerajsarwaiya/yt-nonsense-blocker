import {
  listTrustedVoters,
  listUsers,
  setUserRole,
  setVoterFlags,
} from "@07-YT-Nonsense-blocker-extension/db/repos/admin";
import { z } from "zod";

import { adminProcedure, router } from "../index";

const voterIdSchema = z
  .string()
  .regex(/^[0-9a-f]{64}$/i, "Must be a 64-character hex voter id");

export const adminRouter = router({
  listTrustedVoters: adminProcedure.query(() => listTrustedVoters()),

  setVoterFlags: adminProcedure
    .input(
      z.object({
        voterId: voterIdSchema,
        isVip: z.boolean(),
        isVeto: z.boolean(),
      }),
    )
    .mutation(async ({ input }) => {
      await setVoterFlags(input.voterId, {
        isVip: input.isVip,
        isVeto: input.isVeto,
      });
      return listTrustedVoters();
    }),

  listUsers: adminProcedure.query(() => listUsers()),

  setUserRole: adminProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        role: z.enum(["user", "admin"]),
      }),
    )
    .mutation(async ({ input }) => {
      await setUserRole(input.userId, input.role);
      return listUsers();
    }),
});
