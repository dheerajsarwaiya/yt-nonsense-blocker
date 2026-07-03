import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config(); // loads packages/db/.env (PROD_DATABASE_URL)

// Applies the canonical `prod-migrations` to the PRODUCTION database from your
// machine. Migrations are GENERATED offline via drizzle-generate.config.ts, so
// generating never needs this credential. Guarded: a missing URL must hard-fail,
// never silently fall back to a local default DB.
if (!process.env.PROD_DATABASE_URL) {
  throw new Error(
    "PROD_DATABASE_URL is not set (packages/db/.env). Required to apply prod migrations.",
  );
}

export default defineConfig({
  schema: "./src/schema",
  out: "./src/prod-migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.PROD_DATABASE_URL,
  },
});
