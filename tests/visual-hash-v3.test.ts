import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { generateVisualHashV2, isSimilarFingerprint, visualFingerprintDistance } from "../lib/visual-hash";
import { generateVisualHashV3, matchVisualFrames, parseVisualHashV3 } from "../lib/visual-hash-v3";
import { findSimilarRows } from "../lib/similarity-groups";

test("visual hash v3 separates a subtle static variant accepted by v2", async () => {
  const base = await staticSticker(false);
  const variant = await staticSticker(true);

  assert.ok(isSimilarFingerprint(visualFingerprintDistance(
    await generateVisualHashV2(base),
    await generateVisualHashV2(variant),
  )));
  assert.equal(isSimilarVisualHashV3(await generateVisualHashV3(base), await generateVisualHashV3(variant)), false);
});

test("visual hash v3 checks later frames when GIFs share the first frame", async () => {
  const left = await animatedSticker([16, 8, 8, 16]);
  const right = await animatedSticker([16, 24, 24, 16]);

  assert.equal(await generateVisualHashV2(left), await generateVisualHashV2(right));
  assert.equal(isSimilarVisualHashV3(await generateVisualHashV3(left), await generateVisualHashV3(right)), false);
});

test("visual hash v3 keeps a GIF match after resizing and palette conversion", async () => {
  const original = await animatedSticker([16, 8, 16, 8]);
  const converted = await sharp(original, { animated: true })
    .resize(24, 24, { fit: "inside" })
    .gif({ colours: 32, delay: 100 })
    .toBuffer();

  assert.equal(isSimilarVisualHashV3(await generateVisualHashV3(original), await generateVisualHashV3(converted)), true);
});

test("visual hash v3 keeps the same static sticker after resizing and re-encoding", async () => {
  const original = await staticSticker(false);
  const converted = await sharp(original).resize(48).webp({ quality: 82 }).toBuffer();
  assert.ok(isSimilarVisualHashV3(await generateVisualHashV3(original), await generateVisualHashV3(converted)));
});

test("similarity review uses detailed fingerprints and keeps legacy candidates until backfilled", async () => {
  const left = await staticSticker(false);
  const right = await staticSticker(true);
  const original = {
    id: "original", characterId: "character", visualHashV2: await generateVisualHashV2(left),
    visualHashV3: await generateVisualHashV3(left),
  };
  const variant = {
    id: "variant", characterId: "character", visualHashV2: await generateVisualHashV2(right),
    visualHashV3: await generateVisualHashV3(right), name: "variant", status: "approved" as const,
    previewSrc: "https://example.test/variant.webp",
  };
  assert.deepEqual(findSimilarRows(original, [variant]), []);
  assert.equal(findSimilarRows(original, [{ ...variant, visualHashV3: null }])[0]?.id, "variant");
});

function isSimilarVisualHashV3(left: string, right: string) {
  return matchVisualFrames(parseVisualHashV3(left), parseVisualHashV3(right));
}

async function staticSticker(variant: boolean) {
  const patch = variant ? '<rect x="28" y="28" width="4" height="4" fill="white"/>' : "";
  return sharp(Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">
      <rect width="64" height="64" fill="white"/>
      <circle cx="32" cy="32" r="20" fill="#222"/>
      <circle cx="25" cy="27" r="3" fill="white"/>
      <circle cx="39" cy="27" r="3" fill="white"/>
      <path d="M24 40Q32 48 40 40" fill="none" stroke="white" stroke-width="2"/>
      ${patch}
    </svg>
  `)).png().toBuffer();
}

async function animatedSticker(columns: readonly number[]) {
  const frames = await Promise.all(columns.map((center) => sharp(Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">
      <rect width="32" height="32" fill="white"/>
      <circle cx="${center}" cy="16" r="6" fill="black"/>
    </svg>
  `)).png().toBuffer()));
  return sharp(frames, { join: { animated: true } })
    .gif({ delay: columns.map(() => 100), loop: 0, keepDuplicateFrames: true })
    .toBuffer();
}
