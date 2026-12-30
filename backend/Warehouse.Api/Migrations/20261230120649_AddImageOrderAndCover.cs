using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Warehouse.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddImageOrderAndCover : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "DisplayOrder",
                table: "WarehouseImages",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<bool>(
                name: "IsCover",
                table: "WarehouseImages",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.Sql("""
                UPDATE "WarehouseImages" AS wi
                SET "DisplayOrder" = ordered."RowNumber"
                FROM (
                    SELECT
                        "Id",
                        ROW_NUMBER() OVER (
                            PARTITION BY "WarehouseListingId"
                            ORDER BY "Id"
                        ) AS "RowNumber"
                    FROM "WarehouseImages"
                ) AS ordered
                WHERE wi."Id" = ordered."Id";
                """);

            migrationBuilder.Sql("""
                UPDATE "WarehouseImages" AS wi
                SET "IsCover" = true
                FROM (
                    SELECT DISTINCT ON ("WarehouseListingId")
                        "Id"
                    FROM "WarehouseImages"
                    ORDER BY "WarehouseListingId", "DisplayOrder", "Id"
                ) AS first_images
                WHERE wi."Id" = first_images."Id";
                """);

            migrationBuilder.CreateIndex(
                name: "IX_WarehouseImages_WarehouseListingId_DisplayOrder",
                table: "WarehouseImages",
                columns: new[] { "WarehouseListingId", "DisplayOrder" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_WarehouseImages_WarehouseListingId_DisplayOrder",
                table: "WarehouseImages");

            migrationBuilder.DropColumn(
                name: "DisplayOrder",
                table: "WarehouseImages");

            migrationBuilder.DropColumn(
                name: "IsCover",
                table: "WarehouseImages");
        }
    }
}
