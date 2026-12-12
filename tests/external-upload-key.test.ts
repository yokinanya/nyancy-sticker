import assert from "node:assert/strict";
import test from "node:test";
import { issueExternalUploadKey, validateExternalUploadKey } from "../lib/external-upload-key";

const input = {
  category: "miya",
  fileName: "cat.gif",
  hash: "0123456789abcdef",
  userId: "robot-user-id",
  requestId: "00000000-0000-4000-8000-000000000001",
};
const secret = "test-api-secret";

test("external upload keys are scoped to their category, file name, hash, and signature", () => {
  const key = issueExternalUploadKey(input, secret);
  assert.equal(
    validateExternalUploadKey(key, input, secret),
    true,
  );
  assert.equal(validateExternalUploadKey(key, { ...input, category: "other" }, secret), false);
  assert.equal(validateExternalUploadKey(key, { ...input, fileName: "other.gif" }, secret), false);
  assert.equal(validateExternalUploadKey(key, { ...input, hash: "fedcba9876543210" }, secret), false);
  assert.equal(validateExternalUploadKey(key, { ...input, userId: "another-user" }, secret), false);
  assert.equal(validateExternalUploadKey(key, input, "another-secret"), false);
});

test("arbitrary external temporary object paths are rejected", () => {
  assert.equal(
    validateExternalUploadKey("tmp/uploads/external/victim.gif", input, secret),
    false,
  );
});
