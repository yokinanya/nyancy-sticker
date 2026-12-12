import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { externalUploads, stickers } from "@/drizzle/schema";
import { db } from "@/lib/db";
import { duplicateExternalSticker, ExternalApiError, type ExternalCompletionInput, type ExternalPresignInput } from "@/lib/external-api";
import type { ExternalCredential } from "@/lib/external-tokens";
import { extOfName } from "@/lib/image-shared";
import { presignedPutObjectUrl, remove } from "@/lib/r2";
import { revalidatePendingStickerData } from "@/lib/route-cache-revalidation";
import { insertPendingSticker, isDuplicateStickerError } from "@/lib/sticker-record";
import { uploadStickerObject } from "@/lib/upload";

const TEMP_CACHE_CONTROL = "no-store";
const EXPIRES_IN_SECONDS = 300;
const MILLISECONDS_PER_SECOND = 1000;

interface UploadRequest<T> {
  readonly input: T;
  readonly credential: ExternalCredential;
  readonly requirePublicCategory: (categoryId: string) => Promise<void>;
}

export async function presignExternalSticker({ input, credential, requirePublicCategory }: UploadRequest<ExternalPresignInput>) {
  await requirePublicCategory(input.category);
  const id = randomUUID();
  const key = temporaryKey({ id, fileName: input.fileName }, credential.appId);
  const expiresAt = new Date(Date.now() + EXPIRES_IN_SECONDS * MILLISECONDS_PER_SECOND);
  const uploadUrl = await presignedPutObjectUrl({
    key, contentType: input.contentType, cacheControl: TEMP_CACHE_CONTROL, expiresInSeconds: EXPIRES_IN_SECONDS,
  });
  await db.insert(externalUploads).values({
    id, tokenId: credential.id, categoryId: input.category, fileName: input.fileName,
    contentType: input.contentType, size: input.size, hash: input.hash, expiresAt,
  });
  return { uploadId: id, uploadUrl, headers: { "Content-Type": input.contentType, "Cache-Control": TEMP_CACHE_CONTROL } };
}

export async function completeExternalSticker(context: UploadRequest<ExternalCompletionInput>) {
  const { input, credential, requirePublicCategory } = context;
  const [ticket] = await db.select().from(externalUploads)
    .where(and(eq(externalUploads.id, input.uploadId), eq(externalUploads.tokenId, credential.id))).limit(1);
  if (!ticket) throw new ExternalApiError(404, "upload_not_found", "找不到该令牌对应的直传记录。");
  const key = temporaryKey(ticket, credential.appId);
  const previous = await findCompletedSticker(ticket.id);
  if (previous) {
    await remove(key);
    return { ...previous, created: false as const };
  }
  if (ticket.expiresAt.getTime() <= Date.now()) throw uploadExpired();
  await requirePublicCategory(ticket.categoryId);
  return completeNewUpload({ context, ticket, key });
}

async function completeNewUpload(options: {
  readonly context: UploadRequest<ExternalCompletionInput>;
  readonly ticket: typeof externalUploads.$inferSelect;
  readonly key: string;
}) {
  const { context: { input, credential }, ticket, key } = options;
  try {
    const uploaded = await uploadStickerObject({
      key, fileName: ticket.fileName, categoryId: ticket.categoryId, removeAfterUpload: false,
      expectedHash: ticket.hash, expectedSize: ticket.size, expectedContentType: ticket.contentType,
    });
    await insertPendingSticker({
      category: ticket.categoryId, name: input.name, tags: input.tags,
      uploaded, externalAppId: credential.appId, externalUploadId: ticket.id,
    });
    revalidatePendingStickerData();
    await remove(key);
    return { id: uploaded.hash, status: "pending" as const, created: true as const };
  } catch (error) {
    return resolveCompletionError({ error, uploadId: ticket.id, key });
  }
}

async function resolveCompletionError({ error, uploadId, key }: { error: unknown; uploadId: string; key: string }) {
  const duplicate = isDuplicateStickerError(error) || isUploadIdConflict(error);
  const missing = isMissingObject(error);
  if (!duplicate && !missing) throw error;
  const previous = await findCompletedSticker(uploadId);
  if (previous) {
    if (!missing) await remove(key);
    return { ...previous, created: false as const };
  }
  if (missing) throw uploadExpired();
  await remove(key);
  throw duplicateExternalSticker();
}

function findCompletedSticker(id: string) {
  return db.query.stickers.findFirst({
    columns: { id: true, status: true },
    where: eq(stickers.externalUploadId, id),
  });
}

function temporaryKey(ticket: { id: string; fileName: string }, appId: string) {
  const ext = extOfName(ticket.fileName);
  if (!ext) throw new Error("直传记录的文件扩展名无效。");
  return `tmp/uploads/external/${appId}/${ticket.id}.${ext}`;
}

function isMissingObject(error: unknown) {
  if (!(error instanceof Error)) return false;
  const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
  return status === 404 || error.name === "NoSuchKey" || error.name === "NotFound";
}

function isUploadIdConflict(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const cause = (error.cause ?? error) as { code?: string; constraint?: string };
  return cause.code === "23505" && cause.constraint === "sticker_external_upload_id_unique";
}

function uploadExpired() {
  return new ExternalApiError(410, "upload_expired", "临时上传已过期或文件不存在，请重新上传。");
}
