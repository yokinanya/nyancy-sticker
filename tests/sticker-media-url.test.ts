import assert from "node:assert/strict";
import test from "node:test";
import { stickerDownloadOrigin, trustedMediaPath } from "../lib/sticker-media-url";

const settings = { cdnHost: "images.example.test", keyPrefix: "nyancy-sticker", cosOriginalImage: true };
const origin = "https://images.example.test/nyancy-sticker/";

test("downloads use the configured CDN path and preserve the COS original-image parameter", () => {
  const path = "stickers/miya/%E7%8C%AB/a.gif";
  const target = new URL(origin + path);
  const current = origin + path + "?ci-process=originImage";
  assert.equal(trustedMediaPath(target, settings), path);
  assert.equal(stickerDownloadOrigin(target, settings)?.href, current);
  assert.equal(stickerDownloadOrigin(new URL(current), settings)?.href, current);
});

test("only the configured project and public media directories are accepted", () => {
  for (const input of [
    "https://old.example.test/stickers/miya/cat.gif",
    "https://old.example.test/nyancy-sticker/stickers/miya/cat.gif",
    "https://images.example.test/stickers/miya/cat.gif",
    "https://images.example.test/other/stickers/miya/cat.gif",
    origin + "tmp/uploads/private.gif",
  ]) {
    assert.equal(stickerDownloadOrigin(new URL(input), settings), null);
  }
});
