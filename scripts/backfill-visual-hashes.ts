import { config as loadEnv } from "dotenv";
import { and, eq, inArray, isNull, or } from "drizzle-orm";

loadEnv({ path: ".env.local", quiet: true });

const { db } = await import("../lib/db.js");
const { stickers } = await import("../drizzle/schema.js");
const { generateVisualHash, generateVisualHashV2 } = await import("../lib/visual-hash.js");
const { generateVisualHashV3 } = await import("../lib/visual-hash-v3.js");

const BACKFILL_STATUSES = ["approved", "pending"] as const;

async function main(): Promise<void> {
  const rows = await loadRows();
  console.log(`需要补齐视觉指纹：${rows.length} 张`);

  for (const row of rows) {
    const original = await fetchOriginal(row.src);
    const values = await missingHashValues(row, original);
    const [updated] = await db.update(stickers).set(values).where(and(
      eq(stickers.id, row.id), eq(stickers.src, row.src), inArray(stickers.status, BACKFILL_STATUSES),
    )).returning({ id: stickers.id });
    if (!updated) throw new Error(`贴纸 ${row.id} 在补算期间发生变更，请重新运行。`);
    console.log(`✓ ${row.id} -> ${Object.keys(values).join(", ")}`);
  }

  const remaining = await loadRows();
  if (remaining.length > 0) throw new Error(`仍有 ${remaining.length} 张贴纸需要补算。`);
  console.log("✓ visualHash backfill 完成");
}

function loadRows() {
  return db
    .select({ id: stickers.id, src: stickers.src, visualHash: stickers.visualHash,
      visualHashV2: stickers.visualHashV2, visualHashV3: stickers.visualHashV3 })
    .from(stickers)
    .where(
      and(
        inArray(stickers.status, BACKFILL_STATUSES),
        or(isNull(stickers.visualHash), isNull(stickers.visualHashV2), isNull(stickers.visualHashV3)),
      ),
    )
    .orderBy(stickers.id);
}

async function missingHashValues(
  row: Awaited<ReturnType<typeof loadRows>>[number],
  original: Buffer,
) {
  const [visualHash, visualHashV2, visualHashV3] = await Promise.all([
    row.visualHash ?? generateVisualHash(original),
    row.visualHashV2 ?? generateVisualHashV2(original),
    row.visualHashV3 ?? generateVisualHashV3(original),
  ]);
  return { visualHash, visualHashV2, visualHashV3 };
}

async function fetchOriginal(src: string): Promise<Buffer> {
  const response = await fetch(src);
  if (!response.ok) {
    throw new Error(`下载原图失败：${src}，HTTP ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
