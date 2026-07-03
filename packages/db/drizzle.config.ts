import dotenv from "dotenv";
import { defineConfig } from "drizzle-kit";

// Local development. DATABASE_URL lives in apps/server/.env (shared with the
// server). Applies the disposable `dev-migrations` history to your local DB.
dotenv.config({
  path: "../../apps/server/.env",
});

export default defineConfig({
  schema: "./src/schema",
  out: "./src/dev-migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL || "",
  },
});
