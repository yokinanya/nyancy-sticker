CREATE TABLE "external_app" (
  "id" text PRIMARY KEY,
  "name" text NOT NULL UNIQUE
);
--> statement-breakpoint
CREATE TABLE "external_token" (
  "id" text PRIMARY KEY,
  "appId" text NOT NULL REFERENCES "external_app" ("id"),
  "name" text NOT NULL,
  "digest" text NOT NULL UNIQUE,
  "canRead" boolean NOT NULL,
  "canSubmit" boolean NOT NULL,
  "expiresAt" timestamptz NOT NULL,
  "revokedAt" timestamptz,
  CONSTRAINT "external_token_has_scope" CHECK ("canRead" OR "canSubmit")
);
--> statement-breakpoint
CREATE INDEX "external_token_app_idx" ON "external_token" ("appId");
--> statement-breakpoint
CREATE TABLE "external_upload" (
  "id" text PRIMARY KEY,
  "tokenId" text NOT NULL REFERENCES "external_token" ("id"),
  "categoryId" text NOT NULL REFERENCES "category" ("id") ON DELETE CASCADE,
  "fileName" text NOT NULL,
  "contentType" text NOT NULL,
  "size" integer NOT NULL,
  "hash" text NOT NULL,
  "expiresAt" timestamptz NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sticker"
  ADD COLUMN "externalAppId" text REFERENCES "external_app" ("id"),
  ADD COLUMN "externalUploadId" text CONSTRAINT "sticker_external_upload_id_unique" UNIQUE,
  ADD CONSTRAINT "sticker_single_submission_source"
    CHECK ("externalAppId" IS NULL OR "submittedById" IS NULL);
--> statement-breakpoint
CREATE INDEX "sticker_external_app_idx" ON "sticker" ("externalAppId");
