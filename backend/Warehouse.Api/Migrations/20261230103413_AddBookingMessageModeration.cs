using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Warehouse.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddBookingMessageModeration : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "HiddenAt",
                table: "BookingMessages",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "HiddenById",
                table: "BookingMessages",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsHidden",
                table: "BookingMessages",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "IsReported",
                table: "BookingMessages",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "ModerationNote",
                table: "BookingMessages",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReportReason",
                table: "BookingMessages",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ReportedAt",
                table: "BookingMessages",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ReportedById",
                table: "BookingMessages",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ReviewedAt",
                table: "BookingMessages",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ReviewedById",
                table: "BookingMessages",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_BookingMessages_HiddenById",
                table: "BookingMessages",
                column: "HiddenById");

            migrationBuilder.CreateIndex(
                name: "IX_BookingMessages_IsReported_ReviewedAt",
                table: "BookingMessages",
                columns: new[] { "IsReported", "ReviewedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_BookingMessages_ReportedById",
                table: "BookingMessages",
                column: "ReportedById");

            migrationBuilder.CreateIndex(
                name: "IX_BookingMessages_ReviewedById",
                table: "BookingMessages",
                column: "ReviewedById");

            migrationBuilder.AddForeignKey(
                name: "FK_BookingMessages_Users_HiddenById",
                table: "BookingMessages",
                column: "HiddenById",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_BookingMessages_Users_ReportedById",
                table: "BookingMessages",
                column: "ReportedById",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_BookingMessages_Users_ReviewedById",
                table: "BookingMessages",
                column: "ReviewedById",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_BookingMessages_Users_HiddenById",
                table: "BookingMessages");

            migrationBuilder.DropForeignKey(
                name: "FK_BookingMessages_Users_ReportedById",
                table: "BookingMessages");

            migrationBuilder.DropForeignKey(
                name: "FK_BookingMessages_Users_ReviewedById",
                table: "BookingMessages");

            migrationBuilder.DropIndex(
                name: "IX_BookingMessages_HiddenById",
                table: "BookingMessages");

            migrationBuilder.DropIndex(
                name: "IX_BookingMessages_IsReported_ReviewedAt",
                table: "BookingMessages");

            migrationBuilder.DropIndex(
                name: "IX_BookingMessages_ReportedById",
                table: "BookingMessages");

            migrationBuilder.DropIndex(
                name: "IX_BookingMessages_ReviewedById",
                table: "BookingMessages");

            migrationBuilder.DropColumn(
                name: "HiddenAt",
                table: "BookingMessages");

            migrationBuilder.DropColumn(
                name: "HiddenById",
                table: "BookingMessages");

            migrationBuilder.DropColumn(
                name: "IsHidden",
                table: "BookingMessages");

            migrationBuilder.DropColumn(
                name: "IsReported",
                table: "BookingMessages");

            migrationBuilder.DropColumn(
                name: "ModerationNote",
                table: "BookingMessages");

            migrationBuilder.DropColumn(
                name: "ReportReason",
                table: "BookingMessages");

            migrationBuilder.DropColumn(
                name: "ReportedAt",
                table: "BookingMessages");

            migrationBuilder.DropColumn(
                name: "ReportedById",
                table: "BookingMessages");

            migrationBuilder.DropColumn(
                name: "ReviewedAt",
                table: "BookingMessages");

            migrationBuilder.DropColumn(
                name: "ReviewedById",
                table: "BookingMessages");
        }
    }
}
