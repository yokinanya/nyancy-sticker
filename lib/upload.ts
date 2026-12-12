import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { categories } from "@/drizzle/schema";
import { download, exists, publicUrlFor, remove, upload } from "@/lib/r2";
import { inspectImageBuffer } from "@/lib/image";
import { previewKey, stickerKey } from "@/lib/keys";
import { generateStickerPreview, previewExtFor } from "@/lib/preview";
import { assertExpectedImageHash, ImageValidationError, MAX_SIZE_BYTES } from "@/lib/image-shared";
import type { StickerExt } from "@/lib/types";

export interface UploadedSticker {
  characterId: string;
  src: string;
  previewSrc: string;
  key: string;
  previewKey: string;
  hash: string;
  visualHash: string;
  visualHashV2: string;
  visualHashV3: string;
  width: number;
  height: number;
  ext: StickerExt;
  baseName: string;
}

/**
 * 上传单张贴纸到对象存储，hash 已存在则复用同一对象不重传。
 * 仅负责文件层，不写 DB；由 caller 决定 insert 哪种 status。
 */
export async function uploadStickerFile(file: File, categoryId: string): Promise<UploadedSticker> {
  const buffer = Buffer.from(await file.arrayBuffer());
  return uploadStickerBuffer(buffer, { fileName: file.name, categoryId });
}

export interface UploadStickerObjectInput {
  readonly key: string;
  readonly fileName: string;
  readonly categoryId: string;
  readonly removeAfterUpload?: boolean;
  readonly expectedHash?: string;
  readonly expectedSize?: number;
  readonly expectedContentType?: string;
}

export async function uploadStickerObject(input: UploadStickerObjectInput): Promise<UploadedSticker> {
  try {
    const object = await download(input.key);
    validateUploadedObject(object, input);
    return await uploadStickerBuffer(object.buffer, input);
  } finally {
    if (input.removeAfterUpload !== false) await remove(input.key);
  }
}

function validateUploadedObject(object: Awaited<ReturnType<typeof download>>, input: UploadStickerObjectInput) {
  if (object.buffer.length === 0) throw new ImageValidationError("empty", "文件内容为空。");
  if (object.buffer.length > MAX_SIZE_BYTES) throw new ImageValidationError("too_large", "文件过大（>8MB）。");
  if (input.expectedSize !== undefined && object.buffer.length !== input.expectedSize) {
    throw new ImageValidationError("invalid_image", "上传图片的字节数与申请直传时不一致。");
  }
  if (input.expectedContentType !== undefined && object.contentType !== input.expectedContentType) {
    throw new ImageValidationError("invalid_image", "上传图片的 Content-Type 与申请直传时不一致。");
  }
}

export async function importExistingStickerObject(
  hash: string,
  fileName: string,
  categoryId: string,
): Promise<UploadedSticker | null> {
  const category = await db.query.categories.findFirst({ where: eq(categories.id, categoryId) });
  if (!category) throw new Error(`分类不存在：${categoryId}`);
  const ext = extFromFileName(fileName);
  const ref = { characterId: category.characterId, slug: category.slug };
  const key = stickerKey(ref, hash, ext);
  if (!(await exists(key))) return null;
  const object = await download(key);
  if (object.buffer.length === 0) throw new ImageValidationError("empty", "文件内容为空。");
  if (object.buffer.length > MAX_SIZE_BYTES) throw new ImageValidationError("too_large", "文件过大（>8MB）。");
  return uploadStickerBuffer(object.buffer, { fileName, categoryId, expectedHash: hash });
}

async function uploadStickerBuffer(
  buffer: Buffer,
  { fileName, categoryId, expectedHash }: Pick<UploadStickerObjectInput, "fileName" | "categoryId" | "expectedHash">,
): Promise<UploadedSticker> {
  const category = await db.query.categories.findFirst({ where: eq(categories.id, categoryId) });
  if (!category) throw new Error(`分类不存在：${categoryId}`);

  const info = await inspectImageBuffer(buffer, fileName);
  if (expectedHash) assertExpectedImageHash(info.hash, expectedHash);
  const ref = { characterId: category.characterId, slug: category.slug };
  const key = stickerKey(ref, info.hash, info.ext);
  const preview = previewKey(ref, info.hash, previewExtFor(info.ext));
  const [src, previewSrc] = await Promise.all([
    uploadIfMissing(key, info.buffer, info.ext),
    uploadPreviewIfMissing(preview, info.buffer, info.ext),
  ]);

  const baseName = fileName.replace(/\.[^./\\]+$/, "");
  return {
    characterId: category.characterId,
    src,
    previewSrc,
    key,
    previewKey: preview,
    hash: info.hash,
    visualHash: info.visualHash,
    visualHashV2: info.visualHashV2,
    visualHashV3: info.visualHashV3,
    width: info.width,
    height: info.height,
    ext: info.ext,
    baseName,
  };
}

async function uploadIfMissing(key: string, buffer: Buffer, ext: StickerExt) {
  if (await exists(key)) return publicUrlFor(key);
  return upload(key, buffer, ext);
}

async function uploadPreviewIfMissing(key: string, buffer: Buffer, ext: StickerExt) {
  if (await exists(key)) return publicUrlFor(key);
  const preview = await generateStickerPreview(buffer, ext);
  return upload(key, preview.buffer, preview.ext);
}

function extFromFileName(fileName: string): StickerExt {
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (ext === "png" || ext === "gif" || ext === "webp" || ext === "jpg" || ext === "jpeg") return ext;
  throw new Error(`不支持的图片格式：${fileName}`);
}
