ALTER TABLE "Reviews"
ADD COLUMN IF NOT EXISTS "OwnerReply" character varying(1000) NULL;

ALTER TABLE "Reviews"
ADD COLUMN IF NOT EXISTS "OwnerReplyAt" timestamp with time zone NULL;

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261230142500_AddReviewOwnerReplies', '10.0.16')
ON CONFLICT ("MigrationId") DO NOTHING;
