using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LuyPOS.Api.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RestaurantFoundation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "code",
                table: "roles",
                type: "character varying(16)",
                maxLength: 16,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "restaurant_settings",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false),
                    name_en = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    name_kh = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    logo_url = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    address = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    phone = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    email = table.Column<string>(type: "character varying(254)", maxLength: 254, nullable: true),
                    opening_hours = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    usd_to_khr_rate = table.Column<decimal>(type: "numeric(11,4)", precision: 11, scale: 4, nullable: false),
                    tax_percent = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    service_charge_percent = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    receipt_header = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    receipt_footer = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    payment_methods = table.Column<string[]>(type: "text[]", nullable: false),
                    auto_confirm_orders = table.Column<bool>(type: "boolean", nullable: false),
                    table_session_timeout_minutes = table.Column<int>(type: "integer", nullable: false),
                    time_zone = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    default_language = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    enabled_languages = table.Column<string[]>(type: "text[]", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_restaurant_settings", x => x.id);
                    table.CheckConstraint("check_restaurant_settings_charges", "tax_percent BETWEEN 0 AND 100 AND service_charge_percent BETWEEN 0 AND 100");
                    table.CheckConstraint("check_restaurant_settings_currency", "currency IN ('USD','KHR') AND usd_to_khr_rate BETWEEN 0.0001 AND 1000000");
                    table.CheckConstraint("check_restaurant_settings_singleton", "id = 1 AND deleted_at IS NULL");
                    table.CheckConstraint("check_restaurant_settings_timeout", "table_session_timeout_minutes BETWEEN 15 AND 1440");
                });

            migrationBuilder.InsertData(
                table: "restaurant_settings",
                columns: new[] { "id", "address", "auto_confirm_orders", "currency", "default_language", "deleted_at", "email", "enabled_languages", "logo_url", "name_en", "name_kh", "opening_hours", "payment_methods", "phone", "receipt_footer", "receipt_header", "service_charge_percent", "table_session_timeout_minutes", "tax_percent", "time_zone", "usd_to_khr_rate" },
                values: new object[] { 1L, null, false, "USD", "en", null, null, new[] { "en", "km" }, null, "LuyPOS", "ភោជនីយដ្ឋាន", null, new[] { "CASH_USD", "CASH_KHR" }, null, null, null, 0m, 240, 0m, "Asia/Phnom_Penh", 4000m });

            migrationBuilder.CreateIndex(
                name: "idx_roles_code",
                table: "roles",
                column: "code",
                unique: true);

            migrationBuilder.AddCheckConstraint(
                name: "check_role_code",
                table: "roles",
                sql: "code IN ('OWNER','STAFF')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "restaurant_settings");

            migrationBuilder.DropIndex(
                name: "idx_roles_code",
                table: "roles");

            migrationBuilder.DropCheckConstraint(
                name: "check_role_code",
                table: "roles");

            migrationBuilder.DropColumn(
                name: "code",
                table: "roles");
        }
    }
}
