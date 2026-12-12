export const IMAGE_CONTENT_TYPES: Readonly<Record<StickerExt, string>> = {
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};
const IMAGE_TYPES = new Set(Object.values(IMAGE_CONTENT_TYPES));
const EXT_MAP: Record<string, "png" | "gif" | "webp" | "jpg" | "jpeg"> = {
  ".png": "png",
  ".gif": "gif",
  ".webp": "webp",
  ".jpg": "jpg",
  ".jpeg": "jpeg",
};

export type StickerExt = "png" | "gif" | "webp" | "jpg" | "jpeg";

export const MAX_SIZE_BYTES = 8 * 1024 * 1024;

export class ImageValidationError extends Error {
  constructor(
    readonly reason: "empty" | "too_large" | "hash_mismatch" | "invalid_image",
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

export function assertExpectedImageHash(actualHash: string, expectedHash: string): void {
  if (actualHash !== expectedHash) {
    throw new ImageValidationError("hash_mismatch", "图片内容与预期 hash 不符。");
  }
}

export function isImageFile(file: File): boolean {
  return IMAGE_TYPES.has(file.type);
}

export function matchesImageType(fileName: string, contentType: string): boolean {
  const ext = extOfName(fileName);
  return ext !== null && IMAGE_CONTENT_TYPES[ext] === contentType;
}

export function extOfName(name: string): StickerExt | null {
  const idx = name.lastIndexOf(".");
  if (idx < 0) return null;
  return EXT_MAP[name.slice(idx).toLowerCase()] ?? null;
}

export function baseName(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(0, idx) : name;
}
