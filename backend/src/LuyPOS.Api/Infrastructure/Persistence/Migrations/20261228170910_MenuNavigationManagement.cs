using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LuyPOS.Api.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class MenuNavigationManagement : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "custom_name",
                table: "menus",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "workspace_route",
                table: "menus",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "idx_menus_workspace_route_active",
                table: "menus",
                column: "workspace_route",
                unique: true,
                filter: "deleted_at IS NULL AND workspace_route IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "idx_menus_workspace_route_active",
                table: "menus");

            migrationBuilder.DropColumn(
                name: "custom_name",
                table: "menus");

            migrationBuilder.DropColumn(
                name: "workspace_route",
                table: "menus");
        }
    }
}
