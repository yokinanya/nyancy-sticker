import assert from "node:assert/strict";
import test from "node:test";
import { resolveStickerCdnHost } from "../lib/sticker-cdn-host";

test("the image host has no default", () => {
  assert.equal(resolveStickerCdnHost(undefined), undefined);
});

test("the image host normalizes a bare hostname", () => {
  assert.equal(resolveStickerCdnHost("  Images.Example.Test  "), "images.example.test");
});

test("the image host rejects URLs and non-host suffixes", () => {
  const invalidValues = [
    "https://r2.example.test",
    "r2.example.test/path",
    "r2.example.test?query=1",
    "r2.example.test:443",
  ];
  invalidValues.forEach((value) => {
    assert.throws(() => resolveStickerCdnHost(value), /NEXT_PUBLIC_STICKER_CDN_HOST/);
  });
});
