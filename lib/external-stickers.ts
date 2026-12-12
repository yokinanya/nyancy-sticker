import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { categories, characters } from "@/drizzle/schema";
import { db } from "@/lib/db";
import { createExternalStickerApi, duplicateExternalSticker, ExternalApiError, SEARCH_PAGE_SIZE } from "@/lib/external-api";
import type { ExternalSearchQuery, ExternalSubmission } from "@/lib/external-api";
import { authenticateExternalToken, type ExternalCredential } from "@/lib/external-tokens";
import { completeExternalSticker, presignExternalSticker } from "@/lib/external-uploads";
import { listCachedCharacterAccessRows } from "@/lib/queries/characters";
import { listCachedCharacterGallery } from "@/lib/queries/stickers";
import { revalidatePendingStickerData } from "@/lib/route-cache-revalidation";
import { createFuse, filterStickers } from "@/lib/search";
import { insertPendingSticker, isDuplicateStickerError } from "@/lib/sticker-record";
import { uploadStickerFile } from "@/lib/upload";

export const externalStickerApi = createExternalStickerApi({
  authenticate: authenticateExternalToken,
  search: searchPublicStickers,
  submit: submitSticker,
  categories: listPublicCategories,
  presign: (input, credential) => presignExternalSticker({ input, credential, requirePublicCategory }),
  complete: (input, credential) => completeExternalSticker({ input, credential, requirePublicCategory }),
});

async function searchPublicStickers({ q, category, page }: ExternalSearchQuery) {
  const publicCharacters = (await listCachedCharacterAccessRows()).filter(({ visibility }) => visibility === "public");
  const galleries = await Promise.all(publicCharacters.map(({ id }) => listCachedCharacterGallery(id)));
  const stickers = galleries.flatMap((gallery) => gallery.stickers);
  const categoryIds = category ? new Set([category]) : null;
  const results = filterStickers(stickers, createFuse(stickers), { query: q, categoryIds, tags: [] });
  const offset = (page - 1) * SEARCH_PAGE_SIZE;
  return { items: results.slice(offset, offset + SEARCH_PAGE_SIZE), total: results.length };
}

function listPublicCategories() {
  return db.select({
    id: categories.id, name: categories.name,
    characterId: characters.id, characterName: characters.name,
  }).from(categories).innerJoin(characters, eq(categories.characterId, characters.id))
    .where(eq(characters.visibility, "public"))
    .orderBy(asc(characters.sortOrder), asc(categories.sortOrder), asc(categories.id));
}

async function submitSticker(input: ExternalSubmission, credential: ExternalCredential) {
  await requirePublicCategory(input.category);
  const uploaded = await uploadStickerFile(input.file, input.category);
  try {
    await insertPendingSticker({
      category: input.category, name: input.name, tags: input.tags,
      uploaded, externalAppId: credential.appId,
    });
  } catch (error) {
    if (isDuplicateStickerError(error)) throw duplicateExternalSticker();
    throw error;
  }
  revalidatePendingStickerData();
  return uploaded.hash;
}

async function requirePublicCategory(categoryId: string): Promise<void> {
  const [category] = await db.select({ id: categories.id }).from(categories)
    .innerJoin(characters, eq(categories.characterId, characters.id))
    .where(and(eq(categories.id, categoryId), eq(characters.visibility, "public"))).limit(1);
  if (!category) throw new ExternalApiError(404, "category_not_found", "找不到可投稿的分类。");
}
