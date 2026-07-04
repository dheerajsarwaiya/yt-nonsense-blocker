import { defineConfig } from "wxt";

// WXT config (https://wxt.dev). Builds an MV3 extension into .output/chrome-mv3.
export default defineConfig({
  manifest: {
    name: "NonsenseFlag — context for YouTube",
    description:
      "Community-verified context on YouTube — flags AI slop, deepfakes, and misleading videos. Informs, never censors. nonsenseflag.com",
    // storage: persist the anonymous voter id. host_permissions: the production API
    // (a `bun run build`). A dev build calls localhost, which the server's CORS `*`
    // allows without a host permission (WXT strips http://localhost from builds anyway).
    permissions: ["storage"],
    host_permissions: ["https://api.nonsenseflag.com/*"],
    icons: {
      16: "icon/16.png",
      32: "icon/32.png",
      48: "icon/48.png",
      128: "icon/128.png",
    },
  },
});
