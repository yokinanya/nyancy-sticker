import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { categories, characters, stickers, users } from "@/drizzle/schema";
import { db } from "@/lib/db";
import { createExternalStickerApi, ExternalApiError, SEARCH_PAGE_SIZE } from "@/lib/external-api";
import type { ExternalCompletionInput, ExternalPresignInput, ExternalSearchQuery, ExternalSubmission } from "@/lib/external-api";
import { normalizeEmail } from "@/lib/oauth-identity";
import { issueExternalUploadKey, validateExternalUploadKey } from "@/lib/external-upload-key";
import { ImageValidationError } from "@/lib/image-shared";
import { listCachedCharacterAccessRows } from "@/lib/queries/characters";
import { listCachedCharacterGallery } from "@/lib/queries/stickers";
import { presignedPutObjectUrl, remove } from "@/lib/r2";
import { revalidatePendingStickerData } from "@/lib/route-cache-revalidation";
import { createFuse, filterStickers } from "@/lib/search";
import { userEmailEquals } from "@/lib/shared-account-adapter";
import { insertPendingSticker, isDuplicateStickerError } from "@/lib/sticker-record";
import { uploadStickerFile, uploadStickerObject } from "@/lib/upload";

const TEMP_OBJECT_CACHE_CONTROL = "no-store";
const PRESIGN_EXPIRES_SECONDS = 300;

export const externalStickerApi = createExternalStickerApi({
  token: process.env.EXTERNAL_API_TOKEN,
  search: searchPublicStickers,
  submit: submitSticker,
  categories: listPublicCategories,
  presign: presignExternalSticker,
  complete: completeExternalSticker,
});

async function searchPublicStickers({ q, category, page }: ExternalSearchQuery) {
  const stickers = await listPublicStickers();
  const categoryIds = category ? new Set([category]) : null;
  const results = filterStickers(stickers, createFuse(stickers), { query: q, categoryIds, tags: [] });
  const offset = (page - 1) * SEARCH_PAGE_SIZE;
  return { items: results.slice(offset, offset + SEARCH_PAGE_SIZE), total: results.length };
}

async function listPublicStickers() {
  const publicCharacters = (await listCachedCharacterAccessRows()).filter((row) => row.visibility === "public");
  const galleries = await Promise.all(publicCharacters.map(({ id }) => listCachedCharacterGallery(id)));
  return galleries.flatMap(({ stickers }) => stickers);
}

async function listPublicCategories() {
  return db.select({
    id: categories.id,
    name: categories.name,
    characterId: characters.id,
    characterName: characters.name,
  }).from(categories)
    .innerJoin(characters, eq(categories.characterId, characters.id))
    .where(eq(characters.visibility, "public"))
    .orderBy(asc(characters.sortOrder), asc(categories.sortOrder), asc(categories.id));
}

async function submitSticker({ category, name, tags, file }: ExternalSubmission) {
  const [user, available] = await Promise.all([getSubmitter(), isPublicCategory(category)]);
  if (!available) throw new ExternalApiError(404, "category_not_found", "找不到可投稿的分类。");

  const uploaded = await uploadStickerFile(file, category);
  try {
    await insertPendingSticker({ category, name, tags, uploaded, userId: user.id });
  } catch (error) {
    if (isDuplicateStickerError(error)) {
      throw new ExternalApiError(409, "duplicate_sticker", "这张图已经存在或已在审核队列里。");
    }
    throw error;
  }
  revalidatePendingStickerData();
  return uploaded.hash;
}

async function presignExternalSticker(input: ExternalPresignInput) {
  const [user, available] = await Promise.all([getSubmitter(), isPublicCategory(input.category)]);
  if (!available) throw new ExternalApiError(404, "category_not_found", "找不到可投稿的分类。");

  const key = issueExternalUploadKey(
    { category: input.category, fileName: input.fileName, hash: input.hash, userId: user.id },
    requireUploadSigningSecret(),
  );
  const uploadUrl = await presignedPutObjectUrl({
    key,
    contentType: input.contentType,
    cacheControl: TEMP_OBJECT_CACHE_CONTROL,
    expiresInSeconds: PRESIGN_EXPIRES_SECONDS,
  });
  return {
    key,
    uploadUrl,
    headers: { "Content-Type": input.contentType, "Cache-Control": TEMP_OBJECT_CACHE_CONTROL },
  };
}

async function completeExternalSticker(input: ExternalCompletionInput) {
  const [user, available] = await Promise.all([getSubmitter(), isPublicCategory(input.category)]);
  if (!available) throw new ExternalApiError(404, "category_not_found", "找不到可投稿的分类。");
  if (!validateExternalUploadKey(input.key, { ...input, userId: user.id }, requireUploadSigningSecret())) {
    throw new ExternalApiError(403, "invalid_upload_key", "上传 key 无效或不属于当前投稿。");
  }
  const existing = await db.query.stickers.findFirst({
    columns: { id: true },
    where: eq(stickers.id, input.hash),
  });
  if (existing) {
    await remove(input.key);
    throw new ExternalApiError(409, "duplicate_sticker", "这张图已经存在或已在审核队列里。");
  }

  let uploaded;
  try {
    uploaded = await uploadStickerObject({
      key: input.key,
      fileName: input.fileName,
      categoryId: input.category,
      removeAfterUpload: false,
      expectedHash: input.hash,
    });
  } catch (error) {
    if (isMissingObjectError(error)) {
      throw new ExternalApiError(410, "upload_expired", "临时上传文件不存在，请重新申请上传地址。");
    }
    if (error instanceof ImageValidationError) await remove(input.key);
    throw error;
  }
  try {
    await insertPendingSticker({ ...input, uploaded, userId: user.id });
  } catch (error) {
    if (isDuplicateStickerError(error)) {
      await remove(input.key);
      throw new ExternalApiError(409, "duplicate_sticker", "这张图已经存在或已在审核队列里。");
    }
    throw error;
  }
  await remove(input.key);
  revalidatePendingStickerData();
  return uploaded.hash;
}

function isMissingObjectError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const status = (error as Error & { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
  return error.name === "NoSuchKey" || error.name === "NotFound" || status === 404;
}

function requireUploadSigningSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new ExternalApiError(503, "upload_signing_unavailable", "上传签名密钥未配置。");
  return secret;
}

async function getSubmitter() {
  const email = normalizeEmail(process.env.EXTERNAL_API_SUBMITTER_EMAIL ?? "");
  if (email) {
    const [user] = await db.select({ id: users.id, emailVerified: users.emailVerified })
      .from(users).where(userEmailEquals(email)).limit(1);
    if (user?.emailVerified) return user;
  }
  throw new ExternalApiError(503, "submitter_unavailable", "API 投稿账号未配置或邮箱尚未验证。");
}

async function isPublicCategory(categoryId: string) {
  const [category] = await db.select({ id: categories.id }).from(categories)
    .innerJoin(characters, eq(categories.characterId, characters.id))
    .where(and(eq(categories.id, categoryId), eq(characters.visibility, "public")))
    .limit(1);
  return Boolean(category);
}
