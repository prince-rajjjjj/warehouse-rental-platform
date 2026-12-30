using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Warehouse.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddAdvancedChatModeration : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ChatFreezeReason",
                table: "Bookings",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ChatFrozenAt",
                table: "Bookings",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ChatFrozenById",
                table: "Bookings",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsChatFrozen",
                table: "Bookings",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "IsAutoFlagged",
                table: "BookingMessages",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateIndex(
                name: "IX_Bookings_ChatFrozenById",
                table: "Bookings",
                column: "ChatFrozenById");

            migrationBuilder.AddForeignKey(
                name: "FK_Bookings_Users_ChatFrozenById",
                table: "Bookings",
                column: "ChatFrozenById",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Bookings_Users_ChatFrozenById",
                table: "Bookings");

            migrationBuilder.DropIndex(
                name: "IX_Bookings_ChatFrozenById",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "ChatFreezeReason",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "ChatFrozenAt",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "ChatFrozenById",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "IsChatFrozen",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "IsAutoFlagged",
                table: "BookingMessages");
        }
    }
}
