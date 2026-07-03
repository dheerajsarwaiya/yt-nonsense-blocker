import { defineConfig } from "tsdown";

export default defineConfig({
  entry: "./src/index.ts",
  format: "esm",
  outDir: "./dist",
  clean: true,
  noExternal: [/@07-YT-Nonsense-blocker-extension\/.*/],
  // Provided by the Bun runtime (`bun dist/index.mjs`) — don't try to bundle it.
  external: ["bun"],
});
