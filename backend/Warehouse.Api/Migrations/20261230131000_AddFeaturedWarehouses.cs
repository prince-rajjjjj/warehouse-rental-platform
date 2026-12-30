using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Warehouse.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddFeaturedWarehouses : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "FeaturedUntil",
                table: "WarehouseListings",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsFeatured",
                table: "WarehouseListings",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateIndex(
                name: "IX_WarehouseListings_Status_IsFeatured_FeaturedUntil",
                table: "WarehouseListings",
                columns: new[] { "Status", "IsFeatured", "FeaturedUntil" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_WarehouseListings_Status_IsFeatured_FeaturedUntil",
                table: "WarehouseListings");

            migrationBuilder.DropColumn(
                name: "FeaturedUntil",
                table: "WarehouseListings");

            migrationBuilder.DropColumn(
                name: "IsFeatured",
                table: "WarehouseListings");
        }
    }
}
