import assert from "node:assert/strict";
import test from "node:test";
import { createExternalStickerApi } from "../lib/external-api";
import { ImageValidationError } from "../lib/image-shared";

const endpoint = "https://example.test/api/v1/stickers";
const token = "external-api-test-token";
const headers = { Authorization: `Bearer ${token}` };
const credential = { id: "token-id", appId: "robot-app-id", canRead: true, canSubmit: true };
const authenticate = async (value: string) => value === token ? credential : null;
const unusedUpload = {
  async presign(): Promise<never> { assert.fail("Unexpected presign"); },
  async complete(): Promise<never> { assert.fail("Unexpected completion"); },
};
const uploadId = "00000000-0000-4000-8000-000000000001";

test("external search rejects unauthorized requests before invoking search", async () => {
  const api = createExternalStickerApi({
    authenticate,
    ...unusedUpload,
    async search() { assert.fail("Unauthorized request reached search"); },
    async submit() { assert.fail("Unauthorized request reached submission"); },
    async categories() { assert.fail("Unauthorized request reached categories"); },
  });
  const response = await api.search(new Request(`${endpoint}?q=cat`));
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("WWW-Authenticate"), "Bearer");
});

test("external search passes query and pagination without requiring a browser session", async () => {
  const api = createExternalStickerApi({
    authenticate,
    ...unusedUpload,
    async search(query) {
      assert.deepEqual(query, { q: "猫", category: "miya", page: 2 });
      return { items: [], total: 21 };
    },
    async submit() { assert.fail("Search reached submission"); },
    async categories() { return []; },
  });
  const response = await api.search(new Request(`${endpoint}?q=%20猫%20&category=miya&page=2`, { headers }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { items: [], total: 21, page: 2, pageSize: 20 });
});

test("external submission returns a pending sticker and rejects invalid form data before upload", async () => {
  let submitted = false;
  const api = createExternalStickerApi({
    authenticate,
    ...unusedUpload,
    async search() { return { items: [], total: 0 }; },
    async submit(input, principal) {
      submitted = true;
      assert.equal(principal.appId, credential.appId);
      assert.equal(input.category, "miya");
      assert.equal(input.name, "猫猫");
      assert.equal(input.file.name, "cat.png");
      return "sticker-id";
    },
    async categories() { return []; },
  });
  const body = new FormData();
  body.set("category", "miya");
  body.set("name", " 猫猫 ");
  const invalid = await api.submit(new Request(endpoint, { method: "POST", headers, body }));
  assert.equal(invalid.status, 400);
  assert.equal(submitted, false);

  body.set("file", new File(["test-body"], "cat.png", { type: "image/png" }));
  const valid = await api.submit(new Request(endpoint, { method: "POST", headers, body }));
  assert.equal(valid.status, 201);
  assert.deepEqual(await valid.json(), { id: "sticker-id", status: "pending" });
});

test("both upload paths reject a file with mismatched extension and MIME before storage", async () => {
  const api = createExternalStickerApi({
    authenticate,
    ...unusedUpload,
    async search() { return { items: [], total: 0 }; },
    async categories() { return []; },
    async submit() { assert.fail("Unexpected storage write"); },
  });
  const body = new FormData();
  body.set("category", "miya");
  body.set("name", "猫");
  body.set("file", new File(["bad"], "cat.gif", { type: "image/png" }));
  assert.equal((await api.submit(new Request(endpoint, { method: "POST", headers, body }))).status, 415);
  const response = await api.presign(new Request(`${endpoint}/presign`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ category: "miya", fileName: "cat.gif", contentType: "image/png", size: 3, hash: "0123456789abcdef" }),
  }));
  assert.equal(response.status, 415);
});

test("image validation errors are reported as client errors", async () => {
  const api = createExternalStickerApi({
    authenticate,
    ...unusedUpload,
    async search() { return { items: [], total: 0 }; },
    async categories() { return []; },
    async submit() { throw new ImageValidationError("invalid_image", "无法解析图片。"); },
  });
  const body = new FormData();
  body.set("category", "miya");
  body.set("name", "猫");
  body.set("file", new File(["bad"], "cat.png", { type: "image/png" }));
  const result = await api.submit(new Request(endpoint, { method: "POST", headers, body }));
  assert.equal(result.status, 400);
  assert.equal((await result.json()).error.code, "invalid_image");
});

test("external clients can request a direct upload and complete it as a pending submission", async () => {
  const calls: string[] = [];
  const api = createExternalStickerApi({
    authenticate,
    async search() { return { items: [], total: 0 }; },
    async submit() { assert.fail("Large file was proxied through the API"); },
    async categories() { return []; },
    async presign(input, principal) {
      calls.push("presign");
      assert.equal(principal.id, credential.id);
      assert.deepEqual(input, {
        category: "miya",
        fileName: "cat.gif",
        contentType: "image/gif",
        size: 5_000_000,
        hash: "0123456789abcdef",
      });
      return { uploadId, uploadUrl: "https://storage.example.test/put", headers: { "Content-Type": "image/gif" } };
    },
    async complete(input, principal) {
      calls.push("complete");
      assert.equal(principal.id, credential.id);
      assert.deepEqual(input, {
        uploadId,
        name: "猫猫",
        tags: "猫,差分",
      });
      return { id: "sticker-id", status: "pending", created: calls.length === 2 };
    },
  });

  const jsonHeaders = { ...headers, "Content-Type": "application/json" };
  const presign = await api.presign(new Request(`${endpoint}/presign`, {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify({ category: "miya", fileName: "cat.gif", contentType: "image/gif", size: 5_000_000, hash: "0123456789abcdef" }),
  }));
  assert.equal(presign.status, 200);
  assert.deepEqual(await presign.json(), {
    uploadId,
    uploadUrl: "https://storage.example.test/put",
    headers: { "Content-Type": "image/gif" },
  });

  const complete = await api.complete(new Request(`${endpoint}/complete`, {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify({
      uploadId,
      name: "猫猫",
      tags: "猫,差分",
    }),
  }));
  assert.equal(complete.status, 201);
  assert.deepEqual(await complete.json(), { id: "sticker-id", status: "pending" });
  const retry = await api.complete(new Request(`${endpoint}/complete`, {
    method: "POST", headers: jsonHeaders, body: JSON.stringify({ uploadId, name: "猫猫", tags: "猫,差分" }),
  }));
  assert.equal(retry.status, 200);
  assert.deepEqual(await retry.json(), { id: "sticker-id", status: "pending" });
  assert.deepEqual(calls, ["presign", "complete", "complete"]);
});

test("external presign rejects unsupported image metadata before allocating storage", async () => {
  let allocated = false;
  const api = createExternalStickerApi({
    authenticate,
    async search() { return { items: [], total: 0 }; },
    async submit() { assert.fail("Unexpected submit"); },
    async categories() { return []; },
    async presign() { allocated = true; return { uploadId, uploadUrl: "unused", headers: {} }; },
    async complete() { assert.fail("Unexpected complete"); },
  });
  const response = await api.presign(new Request(`${endpoint}/presign`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ category: "miya", fileName: "cat.exe", contentType: "application/octet-stream", size: 100, hash: "0123456789abcdef" }),
  }));
  assert.equal(response.status, 415);
  assert.equal(allocated, false);
});

test("read-only and revoked tokens cannot reach any submission handler", async () => {
  let authorized = true;
  const api = createExternalStickerApi({
    authenticate: async () => authorized ? { ...credential, canSubmit: false } : null,
    ...unusedUpload,
    async search() { return { items: [], total: 0 }; },
    async categories() { return []; },
    async submit() { assert.fail("Read-only token reached submission"); },
  });
  for (const handler of [api.submit, api.presign, api.complete]) {
    const response = await handler(new Request(endpoint, { method: "POST", headers }));
    assert.equal(response.status, 403);
  }
  authorized = false;
  assert.equal((await api.categories(new Request(endpoint, { headers }))).status, 401);
});
