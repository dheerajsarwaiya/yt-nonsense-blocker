import { mkdirSync, readFileSync } from "node:fs";

import sharp from "sharp";

// Rasterizes assets/icon.png into the manifest icon sizes (public/icon/<size>.png).
// Run from apps/extension: `bun run icons:generate`. Icons are committed static
// assets, so this only needs re-running when the source changes.
const SIZES = [16, 32, 48, 128];

const source = readFileSync("assets/icon.png");
mkdirSync("public/icon", { recursive: true });

for (const size of SIZES) {
  await sharp(source)
    .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(`public/icon/${size}.png`);
  console.log(`✓ public/icon/${size}.png`);
}
