import assert from "node:assert/strict";
import test from "node:test";
import {
  fetchStickerDownloadFile,
  filenameForBatchSticker,
  orderDownloadableStickers,
  validateBatchDownloadIds,
  type DownloadableSticker,
} from "../lib/batch-download";

test("batch downloads read stored COS addresses through the configured image domain", async (context) => {
  const hosts = { cdnHost: "img.example.test", keyPrefix: "nyancy-sticker", cosOriginalImage: true };
  const urls: string[] = [];
  context.mock.method(globalThis, "fetch", async (url: URL) => {
    urls.push(String(url));
    return new Response("test image");
  });
  const src = "https://img.example.test/nyancy-sticker/stickers/folder/a.jpg?ci-process=originImage";
  const result = await fetchStickerDownloadFile(sticker({ src }), hosts);
  assert.equal(result.body.toString(), "test image");
  assert.deepEqual(urls, [src]);
  await assert.rejects(fetchStickerDownloadFile(sticker({ src: "https://evil.test/stickers/folder/a.jpg" }), hosts),
    /来源不允许/);
  assert.equal(urls.length, 1);
});

test("filenameForBatchSticker keeps safe names and extensions", () => {
  assert.equal(
    filenameForBatchSticker(sticker({ id: "abc123", name: "miya_ok", ext: "gif" })),
    "miya_ok-abc123.gif",
  );
});

test("filenameForBatchSticker sanitizes unsafe names", () => {
  assert.equal(
    filenameForBatchSticker(sticker({ id: "id-1", name: "../坏 名?/贴纸", ext: "png" })),
    "坏_名_贴纸-id-1.png",
  );
});

test("filenameForBatchSticker falls back for empty names", () => {
  assert.equal(
    filenameForBatchSticker(sticker({ id: "empty", name: "?!..", ext: "webp" })),
    "sticker-empty.webp",
  );
});

test("validateBatchDownloadIds rejects invalid payloads", () => {
  assert.throws(() => validateBatchDownloadIds({ ids: [] }), /不能为空/);
  assert.throws(() => validateBatchDownloadIds({ ids: ["ok", ""] }), /非空字符串数组/);
  assert.throws(() => validateBatchDownloadIds({ ids: "ok" }), /字符串数组/);
});

test("validateBatchDownloadIds deduplicates while preserving first occurrence", () => {
  assert.deepEqual(validateBatchDownloadIds({ ids: ["a", "b", "a"] }), ["a", "b"]);
});

test("orderDownloadableStickers keeps requested order and skips missing rows", () => {
  const ordered = orderDownloadableStickers(
    ["b", "missing", "a"],
    [sticker({ id: "a" }), sticker({ id: "b" })],
  );
  assert.deepEqual(ordered.map((item) => item.id), ["b", "a"]);
});

function sticker(overrides: Partial<DownloadableSticker>): DownloadableSticker {
  return {
    id: "id",
    name: "name",
    src: "https://example.test/sticker.png",
    ext: "png",
    ...overrides,
  };
}
