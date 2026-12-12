import "server-only";
import { createHash } from "node:crypto";
import path from "node:path";
import sharp from "sharp";
import type { StickerExt } from "@/lib/types";
import { generateVisualHash, generateVisualHashV2 } from "@/lib/visual-hash";
import { generateVisualHashV3 } from "@/lib/visual-hash-v3";
import { ImageValidationError, matchesImageType } from "@/lib/image-shared";

const EXT_MAP: Readonly<Record<string, StickerExt>> = {
  ".png": "png",
  ".gif": "gif",
  ".webp": "webp",
  ".jpg": "jpg",
  ".jpeg": "jpeg",
};

export interface InspectedImage {
  width: number;
  height: number;
  ext: StickerExt;
  hash: string;
  visualHash: string;
  visualHashV2: string;
  visualHashV3: string;
  buffer: Buffer;
}

export async function inspectImage(file: File): Promise<InspectedImage> {
  const buffer = Buffer.from(await file.arrayBuffer());
  return inspectImageBuffer(buffer, file.name);
}

export async function inspectImageBuffer(buffer: Buffer, fileName: string): Promise<InspectedImage> {
  const ext = extOf(fileName);
  if (!ext) throw new ImageValidationError("invalid_image", `不支持的图片格式：${fileName}`);
  const meta = await sharp(buffer, { animated: true }).metadata().catch((cause: unknown) => {
    throw new ImageValidationError("invalid_image", "无法解析图片。", { cause });
  });
  if (!matchesImageType(fileName, `image/${meta.format}`)) {
    throw new ImageValidationError("invalid_image", "文件扩展名与实际图片格式不一致。");
  }
  const width = meta.width ?? 0;
  const height = meta.pageHeight ?? meta.height ?? 0;
  if (!width || !height) throw new ImageValidationError("invalid_image", "无法读取图片尺寸。");
  const [visualHash, visualHashV2, visualHashV3] = await Promise.all([
    generateVisualHash(buffer),
    generateVisualHashV2(buffer),
    generateVisualHashV3(buffer),
  ]).catch((cause: unknown) => {
    throw new ImageValidationError("invalid_image", "无法解码图片。", { cause });
  });
  const hash = createHash("sha256").update(buffer).digest("hex").slice(0, 16);
  return { width, height, ext, hash, visualHash, visualHashV2, visualHashV3, buffer };
}

export function extOf(fileName: string): StickerExt | null {
  const ext = path.extname(fileName).toLowerCase();
  return EXT_MAP[ext] ?? null;
}

export function baseName(fileName: string): string {
  return path.basename(fileName, path.extname(fileName));
}
