import { defineConfig } from "wxt";

// WXT config (https://wxt.dev). Builds an MV3 extension into .output/chrome-mv3.
export default defineConfig({
  manifest: {
    name: "YouTube Non-Sense Blocker",
    description:
      "Community-verified context pills under YouTube video titles. Informs, never censors.",
    // storage: persist the anonymous voter id. host_permissions: let the content
    // script call the local NSB API cross-origin (the server also sends CORS *).
    permissions: ["storage"],
    host_permissions: ["http://localhost:3000/*"],
  },
});
