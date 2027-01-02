/**
 * generate-icons.ts
 * Converts public/logo.svg into all required app icons, and scripts/share-card.svg
 * into the image shown when a link to the site is shared.
 *
 * Usage:  bun scripts/generate-icons.ts
 */

import sharp from "sharp";

const root = import.meta.dir + "/..";

const svgBuffer = await Bun.file(`${root}/public/logo.svg`).bytes();

interface IconDef {
  out: string;
  size: number;
  padding?: number;
  bg?: string;
}

const icons: IconDef[] = [
  { out: "public/icons/pwa-512x512.png", size: 512 },
  { out: "public/icons/pwa-192x192.png", size: 192 },

  { out: "public/icons/maskable-512x512.png", size: 512, padding: 52, bg: "#ffffff" },

  // apple
  { out: "public/icons/apple-touch-icon.png", size: 180, bg: "#ffffff" },

  // general / android
  { out: "public/icons/icon-256x256.png", size: 256 },
  { out: "public/icons/icon-128x128.png", size: 128 },
  { out: "public/icons/icon-64x64.png", size: 64 }
];

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
    alpha: 1 as const
  };
}

async function generateIcon({ out, size, padding = 0, bg }: IconDef) {
  const outPath = `${root}/${out}`;

  await Bun.write(outPath, "");

  const innerSize = size - padding * 2;

  if (bg && padding === 0) {
    const svgPng = await sharp(svgBuffer).resize(size, size).png().toBuffer();
    const png = await sharp({
      create: { width: size, height: size, channels: 3, background: hexToRgb(bg) }
    })
      .composite([{ input: svgPng }])
      .png()
      .toBuffer();
    await Bun.write(outPath, png);
  } else if (padding > 0 || bg) {
    const svgPng = await sharp(svgBuffer).resize(innerSize, innerSize).png().toBuffer();
    const png = await sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: bg ? hexToRgb(bg) : { r: 0, g: 0, b: 0, alpha: 0 }
      }
    })
      .composite([{ input: svgPng, gravity: "center" }])
      .png()
      .toBuffer();
    await Bun.write(outPath, png);
  } else {
    const png = await sharp(svgBuffer).resize(size, size).png().toBuffer();
    await Bun.write(outPath, png);
  }

  console.log(`${out}  (${size}×${size})`);
}

/** Browsers ask for /favicon.ico on their own. The file is a 32px PNG behind a 22-byte ICO header. */
async function generateFavicon() {
  const size = 32;
  const png = await sharp(svgBuffer).resize(size, size).png().toBuffer();
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header.writeUInt8(size, 6);
  header.writeUInt8(size, 7);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(header.length, 18);
  await Bun.write(`${root}/public/favicon.ico`, Buffer.concat([header, png]));
  console.log(`public/favicon.ico  (${size}×${size})`);
}

console.log("Generating icons from public/logo.svg …\n");

for (const icon of icons) {
  await generateIcon(icon);
}
await generateFavicon();
await sharp(`${root}/scripts/share-card.svg`).png().toFile(`${root}/public/share-card.png`);
console.log("public/share-card.png  (1200×630)");

console.log("\nDone.");
