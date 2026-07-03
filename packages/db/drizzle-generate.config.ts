import { defineConfig } from "drizzle-kit";

// Generate-only config (fully offline) for the canonical `prod-migrations` folder.
// Used by `db:generate:prod` and the `db:check` drift check. Generating a migration
// must NEVER require database credentials, so this config has no connection and no
// guard. Migrations are APPLIED through the guarded drizzle-{prod,staging,deploy}
// configs, each of which throws if its target URL is missing.
export default defineConfig({
  schema: "./src/schema",
  out: "./src/prod-migrations",
  dialect: "postgresql",
});
