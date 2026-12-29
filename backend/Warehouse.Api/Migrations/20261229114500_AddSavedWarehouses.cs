using System;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Warehouse.Api.Data;

#nullable disable

namespace Warehouse.Api.Migrations
{
    /// <inheritdoc />
    [DbContext(typeof(AppDbContext))]
    [Migration("20261229114500_AddSavedWarehouses")]
    public partial class AddSavedWarehouses : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SavedWarehouses",
                columns: table => new
                {
                    UserId = table.Column<int>(type: "integer", nullable: false),
                    WarehouseListingId = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SavedWarehouses", x => new { x.UserId, x.WarehouseListingId });
                    table.ForeignKey(
                        name: "FK_SavedWarehouses_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_SavedWarehouses_WarehouseListings_WarehouseListingId",
                        column: x => x.WarehouseListingId,
                        principalTable: "WarehouseListings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SavedWarehouses_WarehouseListingId_UserId",
                table: "SavedWarehouses",
                columns: new[] { "WarehouseListingId", "UserId" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SavedWarehouses");
        }
    }
}
