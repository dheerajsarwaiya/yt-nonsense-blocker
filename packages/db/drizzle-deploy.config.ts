import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config(); // local dev only; inside containers env comes from the platform (Dokploy)

// Deploy-time migrations (run by the Docker entrypoint, before the server starts).
//
// Applies the canonical `prod-migrations` folder to whatever database THIS
// container points at via DATABASE_URL — so the same image migrates the staging DB
// when deployed as staging and the prod DB when deployed as prod, with no
// env-specific config. Running before the server boots means a deploy can never
// start against a stale schema, and a failed migration fails the deploy loudly
// instead of drifting silently. Guarded so a missing URL aborts rather than hitting
// a default DB.
if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL is not set. The deploy entrypoint needs it to migrate this container's database.",
  );
}

export default defineConfig({
  schema: "./src/schema",
  out: "./src/prod-migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL,
  },
});
