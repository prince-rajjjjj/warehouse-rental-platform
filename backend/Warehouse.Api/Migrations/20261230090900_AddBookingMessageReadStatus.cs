using System;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Warehouse.Api.Data;

#nullable disable

namespace Warehouse.Api.Migrations
{
    /// <inheritdoc />
    [DbContext(typeof(AppDbContext))]
    [Migration("20261230090900_AddBookingMessageReadStatus")]
    public partial class AddBookingMessageReadStatus : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "DeliveredAt",
                table: "BookingMessages",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ReadAt",
                table: "BookingMessages",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_BookingMessages_BookingId_SenderId_ReadAt",
                table: "BookingMessages",
                columns: new[] { "BookingId", "SenderId", "ReadAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_BookingMessages_BookingId_SenderId_ReadAt",
                table: "BookingMessages");

            migrationBuilder.DropColumn(
                name: "DeliveredAt",
                table: "BookingMessages");

            migrationBuilder.DropColumn(
                name: "ReadAt",
                table: "BookingMessages");
        }
    }
}
