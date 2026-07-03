import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config(); // loads packages/db/.env (STAGING_DATABASE_URL)

// Applies the SAME canonical `prod-migrations` folder to the staging database.
// There is intentionally no `db:generate:staging` — migrations are generated once
// via `db:generate:prod` and then promoted (staging → prod), so what you verify on
// staging is byte-for-byte what you ship. Guarded so a missing URL hard-fails.
if (!process.env.STAGING_DATABASE_URL) {
  throw new Error(
    "STAGING_DATABASE_URL is not set (packages/db/.env). Required to apply migrations to the staging DB.",
  );
}

export default defineConfig({
  schema: "./src/schema",
  out: "./src/prod-migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.STAGING_DATABASE_URL,
  },
});
