import "server-only";

import { db } from "@/lib/db";
import { stickers } from "@/drizzle/schema";
import type { UploadedSticker } from "@/lib/upload";
export { isDuplicateStickerError } from "@/lib/sticker-conflict";

interface StickerMetadata {
  category: string;
  name: string;
  tags: string;
  uploaded: UploadedSticker;
}

type PendingStickerInput = StickerMetadata & (
  | { userId: string; externalAppId?: never; externalUploadId?: never }
  | { userId?: never; externalAppId: string; externalUploadId?: string }
);

export type StickerRecordInput = StickerMetadata & { userId: string };

export async function insertPendingSticker(input: PendingStickerInput): Promise<void> {
  await db.insert(stickers).values({
    id: input.uploaded.hash,
    name: input.name,
    src: input.uploaded.src,
    previewSrc: input.uploaded.previewSrc,
    width: input.uploaded.width,
    height: input.uploaded.height,
    ext: input.uploaded.ext,
    hash: input.uploaded.hash,
    visualHash: input.uploaded.visualHash,
    visualHashV2: input.uploaded.visualHashV2,
    visualHashV3: input.uploaded.visualHashV3,
    categoryId: input.category,
    tags: splitTags(input.tags),
    status: "pending",
    submittedById: input.userId,
    externalAppId: input.externalAppId,
    externalUploadId: input.externalUploadId,
  });
}

export async function insertApprovedSticker(input: StickerRecordInput): Promise<void> {
  await db.insert(stickers).values({
    id: input.uploaded.hash,
    name: input.name,
    src: input.uploaded.src,
    previewSrc: input.uploaded.previewSrc,
    width: input.uploaded.width,
    height: input.uploaded.height,
    ext: input.uploaded.ext,
    hash: input.uploaded.hash,
    visualHash: input.uploaded.visualHash,
    visualHashV2: input.uploaded.visualHashV2,
    visualHashV3: input.uploaded.visualHashV3,
    categoryId: input.category,
    tags: splitTags(input.tags),
    status: "approved",
    submittedById: input.userId,
    approvedById: input.userId,
    approvedAt: new Date(),
  });
}

function splitTags(value: string): string[] {
  return [
    ...new Set(
      value
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ];
}
