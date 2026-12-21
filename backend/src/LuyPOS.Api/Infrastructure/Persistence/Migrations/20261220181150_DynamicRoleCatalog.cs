using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LuyPOS.Api.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class DynamicRoleCatalog : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "check_role_code",
                table: "roles");

            migrationBuilder.AddColumn<bool>(
                name: "is_denied",
                table: "user_permissions",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AlterColumn<string>(
                name: "code",
                table: "roles",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(16)",
                oldMaxLength: 16,
                oldNullable: true);

            migrationBuilder.AddColumn<string>(
                name: "kind",
                table: "menus",
                type: "character varying(16)",
                maxLength: 16,
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "check_role_code",
                table: "roles",
                sql: "code IN ('OWNER','STAFF') OR code ~ '^CUSTOM_[0-9a-f]{32}$'");

            migrationBuilder.AddCheckConstraint(
                name: "check_menu_kind",
                table: "menus",
                sql: "kind IN ('MODULE','SUBMODULE','PAGE','PAGE_ACTION')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "check_role_code",
                table: "roles");

            migrationBuilder.DropCheckConstraint(
                name: "check_menu_kind",
                table: "menus");

            migrationBuilder.DropColumn(
                name: "is_denied",
                table: "user_permissions");

            migrationBuilder.DropColumn(
                name: "kind",
                table: "menus");

            migrationBuilder.AlterColumn<string>(
                name: "code",
                table: "roles",
                type: "character varying(16)",
                maxLength: 16,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(40)",
                oldMaxLength: 40,
                oldNullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "check_role_code",
                table: "roles",
                sql: "code IN ('OWNER','STAFF')");
        }
    }
}
