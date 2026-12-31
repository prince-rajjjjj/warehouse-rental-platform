ALTER TABLE "WarehouseListings" ADD COLUMN IF NOT EXISTS "State" character varying(100) NULL;
ALTER TABLE "WarehouseListings" ADD COLUMN IF NOT EXISTS "PostalCode" character varying(6) NULL;
ALTER TABLE "WarehouseListings" ADD COLUMN IF NOT EXISTS "Locality" character varying(160) NULL;
ALTER TABLE "WarehouseListings" ADD COLUMN IF NOT EXISTS "Landmark" character varying(200) NULL;

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261231105000_AddWarehouseAddressDetails', '10.0.16')
ON CONFLICT ("MigrationId") DO NOTHING;
