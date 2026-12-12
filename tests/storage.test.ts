import assert from "node:assert/strict";
import test from "node:test";
import { randomBytes } from "node:crypto";
import { presignedPutObjectUrl, publicUrlFor, keyFromUrl } from "../lib/r2-core";

const request = {
  key: "tmp/uploads/user-id/test.gif",
  contentType: "image/gif",
  cacheControl: "no-store",
  expiresInSeconds: 300,
};
const settings = {
  STORAGE_BUCKET: "stickers-1234567890",
  STORAGE_ACCESS_KEY_ID: "test-client",
  STORAGE_SECRET_ACCESS_KEY: randomBytes(32).toString("hex"),
  NEXT_PUBLIC_STICKER_CDN_HOST: "images.example.test",
};
const cos = {
  ...settings,
  STORAGE_PROVIDER: "cos",
  STORAGE_REGION: "ap-shanghai",
  STORAGE_KEY_PREFIX: "nyancy-sticker",
  STORAGE_COS_ORIGIN_PROTECTION: "true",
};

test("COS PUT signs the virtual bucket endpoint, the bucket region and required upload headers", async () => {
  const url = new URL(await presignedPutObjectUrl(request, cos));
  assert.equal(url.hostname, "stickers-1234567890.cos.ap-shanghai.myqcloud.com");
  assert.equal(url.pathname, "/nyancy-sticker/tmp/uploads/user-id/test.gif");
  assert.equal(url.searchParams.has("ci-process"), false);
  assert.match(url.searchParams.get("X-Amz-Credential")!, /\/ap-shanghai\/s3\/aws4_request$/);
  assert.equal(url.searchParams.get("X-Amz-SignedHeaders"), "cache-control;content-type;host");
  assert.equal(url.searchParams.get("X-Amz-Expires"), "300");
  assert.equal(url.searchParams.has("x-amz-checksum-crc32"), false);
});

test("Bitiful uses its S4 region and bucket without reading R2 credentials", async () => {
  const url = new URL(await presignedPutObjectUrl(request, { ...settings, STORAGE_PROVIDER: "bitiful" }));
  assert.equal(url.hostname, "stickers-1234567890.s3.bitiful.net");
  assert.match(url.searchParams.get("X-Amz-Credential")!, /\/cn-east-1\/s3\/aws4_request$/);
});

test("new uploads publish the CDN host and only current links resolve to object keys", () => {
  const key = "stickers/miya/cat/abc.png";
  const url = "https://images.example.test/nyancy-sticker/stickers/miya/cat/abc.png?ci-process=originImage";
  assert.equal(publicUrlFor(key, cos), url);
  assert.equal(keyFromUrl("https://old.example.test/" + key, cos), null);
  assert.equal(keyFromUrl(url, cos), key);
  assert.equal(keyFromUrl("https://images.example.test/" + key, cos), null);
  assert.equal(keyFromUrl("https://elsewhere.example.test/" + key, cos), null);
});

test("object keys with escaped category names survive URL creation, deletion and re-import", () => {
  const key = "stickers/miya/%E7%8C%AB/abc.png";
  const url = publicUrlFor(key, cos);
  assert.equal(keyFromUrl(url, cos), key);
  assert.equal(keyFromUrl("https://images.example.test/nyancy-sticker/tmp/uploads/a.png", cos), null);
});

test("incomplete COS settings cannot sign with another storage account", async () => {
  await assert.rejects(presignedPutObjectUrl(request, { ...cos, STORAGE_REGION: "" }), /STORAGE_REGION/);
  await assert.rejects(presignedPutObjectUrl(request, { ...cos, NEXT_PUBLIC_STICKER_CDN_HOST: "" }),
    /NEXT_PUBLIC_STICKER_CDN_HOST/);
  await assert.rejects(presignedPutObjectUrl(request, { ...cos, STORAGE_PROVIDER: "invalid" }), /STORAGE_PROVIDER/);
});
