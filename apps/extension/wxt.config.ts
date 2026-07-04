import { defineConfig } from "wxt";

// WXT config (https://wxt.dev). Builds an MV3 extension into .output/chrome-mv3.
export default defineConfig({
  manifest: {
    name: "NonsenseFlag — context for YouTube",
    description:
      "Community-verified context on YouTube — flags AI slop, deepfakes, and misleading videos. Informs, never censors. nonsenseflag.com",
    // storage: persist the anonymous voter id. host_permissions: let the content
    // script call the local NSB API cross-origin (the server also sends CORS *).
    permissions: ["storage"],
    host_permissions: ["http://localhost:3000/*"],
  },
});
