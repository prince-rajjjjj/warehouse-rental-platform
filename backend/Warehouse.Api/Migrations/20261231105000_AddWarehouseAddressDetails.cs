using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Warehouse.Api.Migrations
{
    public partial class AddWarehouseAddressDetails : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "State",
                table: "WarehouseListings",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PostalCode",
                table: "WarehouseListings",
                type: "character varying(6)",
                maxLength: 6,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Locality",
                table: "WarehouseListings",
                type: "character varying(160)",
                maxLength: 160,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Landmark",
                table: "WarehouseListings",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "Landmark", table: "WarehouseListings");
            migrationBuilder.DropColumn(name: "Locality", table: "WarehouseListings");
            migrationBuilder.DropColumn(name: "PostalCode", table: "WarehouseListings");
            migrationBuilder.DropColumn(name: "State", table: "WarehouseListings");
        }
    }
}
