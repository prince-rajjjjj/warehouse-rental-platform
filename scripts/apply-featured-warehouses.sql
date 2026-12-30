ALTER TABLE "WarehouseListings"
ADD COLUMN IF NOT EXISTS "FeaturedUntil" timestamp with time zone NULL;

ALTER TABLE "WarehouseListings"
ADD COLUMN IF NOT EXISTS "IsFeatured" boolean NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS "IX_WarehouseListings_Status_IsFeatured_FeaturedUntil"
ON "WarehouseListings" ("Status", "IsFeatured", "FeaturedUntil");

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261230131000_AddFeaturedWarehouses', '10.0.16')
ON CONFLICT ("MigrationId") DO NOTHING;
