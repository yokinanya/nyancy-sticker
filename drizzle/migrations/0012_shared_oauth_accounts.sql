ALTER TABLE "user" ADD COLUMN "catnookLogin" text;
--> statement-breakpoint
CREATE UNIQUE INDEX "user_normalized_email_idx" ON "user" (lower(btrim("email")));
--> statement-breakpoint
CREATE UNIQUE INDEX "account_user_provider_idx" ON "account" ("userId", "provider");
