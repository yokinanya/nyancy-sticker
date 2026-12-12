import { NextResponse } from "next/server";
import { requireEditor } from "@/lib/auth-helpers";
import { revalidatePublishedStickerData } from "@/lib/route-cache-revalidation";
import { insertApprovedSticker, isDuplicateStickerError } from "@/lib/sticker-record";
import { uploadStickerObject } from "@/lib/upload";

export async function POST(request: Request) {
  try {
    const session = await requireEditor();
    const input = await readCompleteInput(request);
    assertOwnedTempKey(input.key, session.user.id);

    const uploaded = await uploadStickerObject({
      key: input.key,
      fileName: input.fileName,
      categoryId: input.category,
    });

    try {
      await insertApprovedSticker({ ...input, uploaded, userId: session.user.id });
    } catch (err) {
      if (isDuplicateStickerError(err)) {
        return NextResponse.json(
          { ok: false, error: "这张图已经存在或在审核队列里。" },
          { status: 409 },
        );
      }
      throw err;
    }

    revalidatePublishedStickerData([uploaded.characterId]);
    return NextResponse.json({ ok: true, id: uploaded.hash });
  } catch (error) {
    const message = error instanceof Error ? error.message : "上传失败。";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}

async function readCompleteInput(request: Request) {
  const body = (await request.json()) as Partial<Record<string, unknown>>;
  return {
    category: readText(body.category, "category"),
    fileName: readText(body.fileName, "fileName"),
    key: readText(body.key, "key"),
    name: readText(body.name, "name"),
    tags: typeof body.tags === "string" ? body.tags : "",
  };
}

function assertOwnedTempKey(key: string, userId: string): void {
  const prefix = `tmp/uploads/${encodeURIComponent(userId)}/`;
  if (!key.startsWith(prefix)) throw new Error("上传对象不属于当前用户。");
}

function readText(value: unknown, key: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`缺少字段：${key}`);
  }
  return value.trim();
}
