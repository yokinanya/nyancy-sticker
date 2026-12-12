import assert from "node:assert/strict";
import test from "node:test";
import { assertExpectedImageHash, ImageValidationError } from "../lib/image-shared";

test("image completion rejects content that does not match the presigned hash", () => {
  assert.throws(
    () => assertExpectedImageHash("actual-hash", "expected-hash"),
    (error) => error instanceof ImageValidationError && error.reason === "hash_mismatch",
  );
});

test("image completion accepts content matching the presigned hash", () => {
  assert.equal(assertExpectedImageHash("same-hash", "same-hash"), undefined);
});
