import assert from "node:assert/strict";
import test from "node:test";
import { isDuplicateStickerError } from "../lib/sticker-conflict";

test("Drizzle-wrapped sticker uniqueness errors are duplicate submissions", () => {
  for (const constraint of ["sticker_pkey", "sticker_hash_active_idx"]) {
    const cause = Object.assign(new Error("duplicate key"), { code: "23505", constraint });
    assert.ok(isDuplicateStickerError(new Error("Failed query", { cause })));
  }
});

test("other database failures and user-controlled query parameters cannot trigger duplicate reporting", () => {
  const other = Object.assign(new Error("duplicate key"), { code: "23505", constraint: "category_pkey" });
  assert.equal(isDuplicateStickerError(other), false);
  assert.equal(isDuplicateStickerError(new Error("Failed query, params: duplicate key")), false);
});
