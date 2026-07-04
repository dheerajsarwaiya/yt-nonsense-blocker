import { defineConfig } from "wxt";

import { DEV_API_BASE_URL, PROD_API_BASE_URL } from "./api-config";

// WXT config (https://wxt.dev). Builds an MV3 extension into .output/chrome-mv3.
export default defineConfig({
  // manifest is a function so host_permissions tracks the backend: the production
  // host for `wxt build` (command "build"), localhost for `wxt dev` (command
  // "serve"). The extension code (utils/config.ts) picks the matching URL via
  // import.meta.env.MODE, so both stay aligned for the real commands.
  manifest: ({ command }) => {
    const apiBaseUrl =
      command === "build" ? PROD_API_BASE_URL : DEV_API_BASE_URL;
    return {
      name: "NonsenseFlag — context for YouTube",
      description:
        "Community-verified context on YouTube — flags AI slop, deepfakes, and misleading videos. Informs, never censors. nonsenseflag.com",
      // storage: persist the anonymous voter id. host_permissions: let the content
      // script call the NonsenseFlag API cross-origin (the server also sends CORS *).
      permissions: ["storage"],
      host_permissions: [`${apiBaseUrl}/*`],
      icons: {
        16: "icon/16.png",
        32: "icon/32.png",
        48: "icon/48.png",
        128: "icon/128.png",
      },
    };
  },
});
