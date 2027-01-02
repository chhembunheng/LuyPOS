using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LuyPOS.Api.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RestaurantReceiptPaperWidth : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "receipt_paper_width",
                table: "restaurant_settings",
                type: "integer",
                nullable: false,
                defaultValue: 80);

            migrationBuilder.UpdateData(
                table: "restaurant_settings",
                keyColumn: "id",
                keyValue: 1L,
                column: "receipt_paper_width",
                value: 80);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "receipt_paper_width",
                table: "restaurant_settings");
        }
    }
}
