import {
  isAdminUser,
  protectedProcedure,
  publicProcedure,
  router,
} from "../index";
import { adminRouter } from "./admin";

export const appRouter = router({
  healthCheck: publicProcedure.query(() => {
    return "OK";
  }),
  privateData: protectedProcedure.query(({ ctx }) => {
    return {
      message: "This is private",
      user: ctx.session.user,
    };
  }),
  // Lightweight check the web app uses to decide whether to show the admin UI.
  whoami: protectedProcedure.query(({ ctx }) => {
    return { isAdmin: isAdminUser(ctx.session.user) };
  }),
  admin: adminRouter,
});
export type AppRouter = typeof appRouter;
