const UNIQUE_VIOLATION = "23505";
const STICKER_CONSTRAINTS = new Set(["sticker_pkey", "sticker_hash_active_idx"]);

export function isDuplicateStickerError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const cause = error.cause instanceof Error ? error.cause : error;
  if (!("code" in cause) || cause.code !== UNIQUE_VIOLATION) return false;
  if ("constraint" in cause && typeof cause.constraint === "string") {
    return STICKER_CONSTRAINTS.has(cause.constraint);
  }
  return /\b(sticker_pkey|sticker_hash_active_idx)\b/.test(cause.message);
}
