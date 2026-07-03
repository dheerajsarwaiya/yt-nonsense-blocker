import "dotenv/config";
import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  server: {
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),
    CORS_ORIGIN: z.url(),
    // Comma-separated emails always treated as admins (bootstraps the first
    // admin before any user.role is set). Optional.
    ADMIN_EMAILS: z.string().optional(),
    // Redis connection for the getVideoTags read-cache. Optional — when unset the
    // cache is a transparent no-op (reads go straight to Postgres).
    REDIS_URL: z.string().optional(),
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  },
  runtimeEnv: process.env,
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  emptyStringAsUndefined: true,
});
