UPDATE "sticker"
SET
  "src" = CASE
    WHEN "src" LIKE 'https://s3.yokina.moe/stickers/%'
      THEN 'https://cos-gz.yokina.top/nyancy-sticker/' ||
        split_part(split_part(substr("src", length('https://s3.yokina.moe/') + 1), '?', 1), '#', 1) ||
        '?ci-process=originImage'
    ELSE "src"
  END,
  "previewSrc" = CASE
    WHEN "previewSrc" LIKE 'https://s3.yokina.moe/previews/%'
      THEN 'https://cos-gz.yokina.top/nyancy-sticker/' ||
        split_part(split_part(substr("previewSrc", length('https://s3.yokina.moe/') + 1), '?', 1), '#', 1) ||
        '?ci-process=originImage'
    ELSE "previewSrc"
  END
WHERE "src" LIKE 'https://s3.yokina.moe/stickers/%'
   OR "previewSrc" LIKE 'https://s3.yokina.moe/previews/%';
--> statement-breakpoint
UPDATE "character"
SET "backgroundImageUrl" = 'https://cos-gz.yokina.top/nyancy-sticker/' ||
  split_part(split_part(substr("backgroundImageUrl", length('https://s3.yokina.moe/') + 1), '?', 1), '#', 1) ||
  '?ci-process=originImage'
WHERE "backgroundImageUrl" LIKE 'https://s3.yokina.moe/characters/%';
