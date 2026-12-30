using System;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;
using Warehouse.Api.Data;
using Warehouse.Api.Models;

#nullable disable

namespace Warehouse.Api.Migrations
{
    [DbContext(typeof(AppDbContext))]
    [Migration("20261230162000_AddCouponsAndBookingPricing")]
    public partial class AddCouponsAndBookingPricing : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Coupons",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Description = table.Column<string>(type: "character varying(240)", maxLength: 240, nullable: true),
                    DiscountType = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Value = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    MinBookingAmount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: true),
                    MaxUses = table.Column<int>(type: "integer", nullable: true),
                    MaxUsesPerUser = table.Column<int>(type: "integer", nullable: true),
                    ValidFrom = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ValidUntil = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Coupons", x => x.Id);
                });

            migrationBuilder.AddColumn<int>(
                name: "CouponId",
                table: "Bookings",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CouponCode",
                table: "Bookings",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "DiscountAmount",
                table: "Bookings",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "GrossAmount",
                table: "Bookings",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "OwnerPayoutAmount",
                table: "Bookings",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "PlatformFeeAmount",
                table: "Bookings",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "PlatformNetAmount",
                table: "Bookings",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.Sql("""
                UPDATE "Bookings"
                SET
                    "GrossAmount" = "TotalAmount",
                    "PlatformFeeAmount" = ROUND(("TotalAmount" * 0.10)::numeric, 2),
                    "DiscountAmount" = 0,
                    "OwnerPayoutAmount" = ROUND(("TotalAmount" - ("TotalAmount" * 0.10))::numeric, 2),
                    "PlatformNetAmount" = ROUND(("TotalAmount" * 0.10)::numeric, 2)
                WHERE "GrossAmount" = 0;
                """);

            migrationBuilder.CreateIndex(
                name: "IX_Coupons_Code",
                table: "Coupons",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Coupons_IsActive_ValidUntil",
                table: "Coupons",
                columns: new[] { "IsActive", "ValidUntil" });

            migrationBuilder.CreateIndex(
                name: "IX_Bookings_CouponId",
                table: "Bookings",
                column: "CouponId");

            migrationBuilder.AddForeignKey(
                name: "FK_Bookings_Coupons_CouponId",
                table: "Bookings",
                column: "CouponId",
                principalTable: "Coupons",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Bookings_Coupons_CouponId",
                table: "Bookings");

            migrationBuilder.DropTable(name: "Coupons");

            migrationBuilder.DropIndex(
                name: "IX_Bookings_CouponId",
                table: "Bookings");

            migrationBuilder.DropColumn(name: "CouponCode", table: "Bookings");
            migrationBuilder.DropColumn(name: "CouponId", table: "Bookings");
            migrationBuilder.DropColumn(name: "DiscountAmount", table: "Bookings");
            migrationBuilder.DropColumn(name: "GrossAmount", table: "Bookings");
            migrationBuilder.DropColumn(name: "OwnerPayoutAmount", table: "Bookings");
            migrationBuilder.DropColumn(name: "PlatformFeeAmount", table: "Bookings");
            migrationBuilder.DropColumn(name: "PlatformNetAmount", table: "Bookings");
        }
    }
}
