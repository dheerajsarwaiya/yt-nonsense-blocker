import { mkdirSync, readFileSync } from "node:fs";

import sharp from "sharp";

// Rasterizes assets/icon.svg into the manifest icon sizes (public/icon/<size>.png).
// Run from apps/extension: `bun run icons:generate`. Icons are committed static
// assets, so this only needs re-running when the source changes.
const SIZES = [16, 32, 48, 128];

const svg = readFileSync("assets/icon.svg");
mkdirSync("public/icon", { recursive: true });

for (const size of SIZES) {
  await sharp(svg, { density: 512 })
    .resize(size, size)
    .png()
    .toFile(`public/icon/${size}.png`);
  console.log(`✓ public/icon/${size}.png`);
}
