using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace LuyPOS.Api.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class CatalogFoundation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "category_id",
                table: "products",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "description_kh",
                table: "products",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "display_order",
                table: "products",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "image_url",
                table: "products",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "is_featured",
                table: "products",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "name_kh",
                table: "products",
                type: "character varying(160)",
                maxLength: 160,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "preparation_minutes",
                table: "products",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "product_type",
                table: "products",
                type: "character varying(16)",
                maxLength: 16,
                nullable: false,
                defaultValue: "OTHER");

            migrationBuilder.AddColumn<long>(
                name: "station_id",
                table: "products",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "stock_tracking_mode",
                table: "products",
                type: "character varying(16)",
                maxLength: 16,
                nullable: false,
                defaultValue: "NONE");

            migrationBuilder.CreateTable(
                name: "modifier_groups",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    normalized_name = table.Column<string>(type: "character varying(320)", maxLength: 320, nullable: false),
                    min_selections = table.Column<int>(type: "integer", nullable: false),
                    max_selections = table.Column<int>(type: "integer", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    name_kh = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    display_order = table.Column<int>(type: "integer", nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_modifier_groups", x => x.id);
                    table.CheckConstraint("check_modifier_group_selections", "min_selections >= 0 AND max_selections BETWEEN 1 AND 50 AND min_selections <= max_selections");
                });

            migrationBuilder.CreateTable(
                name: "preparation_stations",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    kind = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    name_kh = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    display_order = table.Column<int>(type: "integer", nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_preparation_stations", x => x.id);
                    table.CheckConstraint("check_preparation_station_kind", "kind IN ('KITCHEN','BAR','DESSERT','CUSTOM')");
                });

            migrationBuilder.CreateTable(
                name: "product_categories",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    normalized_name = table.Column<string>(type: "character varying(320)", maxLength: 320, nullable: false),
                    description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    name_kh = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    display_order = table.Column<int>(type: "integer", nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_product_categories", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "product_variants",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    product_id = table.Column<long>(type: "bigint", nullable: false),
                    sku = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    unit_price = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    name_kh = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    display_order = table.Column<int>(type: "integer", nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_product_variants", x => x.id);
                    table.CheckConstraint("check_variant_price", "unit_price >= 0");
                    table.ForeignKey(
                        name: "FK_product_variants_products_product_id",
                        column: x => x.product_id,
                        principalTable: "products",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "modifiers",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    modifier_group_id = table.Column<long>(type: "bigint", nullable: false),
                    additional_price = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    name_kh = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    display_order = table.Column<int>(type: "integer", nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_modifiers", x => x.id);
                    table.CheckConstraint("check_modifier_price", "additional_price >= 0");
                    table.ForeignKey(
                        name: "FK_modifiers_modifier_groups_modifier_group_id",
                        column: x => x.modifier_group_id,
                        principalTable: "modifier_groups",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "product_modifier_groups",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    product_id = table.Column<long>(type: "bigint", nullable: false),
                    modifier_group_id = table.Column<long>(type: "bigint", nullable: false),
                    display_order = table.Column<int>(type: "integer", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_product_modifier_groups", x => x.id);
                    table.ForeignKey(
                        name: "FK_product_modifier_groups_modifier_groups_modifier_group_id",
                        column: x => x.modifier_group_id,
                        principalTable: "modifier_groups",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_product_modifier_groups_products_product_id",
                        column: x => x.product_id,
                        principalTable: "products",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "staff_stations",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    station_id = table.Column<long>(type: "bigint", nullable: false),
                    user_id = table.Column<long>(type: "bigint", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_staff_stations", x => x.id);
                    table.ForeignKey(
                        name: "FK_staff_stations_preparation_stations_station_id",
                        column: x => x.station_id,
                        principalTable: "preparation_stations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_staff_stations_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.InsertData(
                table: "preparation_stations",
                columns: new[] { "id", "code", "deleted_at", "display_order", "is_active", "kind", "name", "name_kh" },
                values: new object[,]
                {
                    { 1L, "KITCHEN", null, 0, true, "KITCHEN", "Kitchen", "ផ្ទះបាយ" },
                    { 2L, "BAR", null, 1, true, "BAR", "Bar", "បារ" },
                    { 3L, "DESSERT", null, 2, true, "DESSERT", "Dessert", "បង្អែម" }
                });

            migrationBuilder.CreateIndex(
                name: "IX_products_category_id",
                table: "products",
                column: "category_id");

            migrationBuilder.CreateIndex(
                name: "IX_products_station_id",
                table: "products",
                column: "station_id");

            migrationBuilder.AddCheckConstraint(
                name: "check_product_display_order",
                table: "products",
                sql: "display_order >= 0");

            migrationBuilder.AddCheckConstraint(
                name: "check_product_preparation_minutes",
                table: "products",
                sql: "preparation_minutes BETWEEN 0 AND 1440");

            migrationBuilder.AddCheckConstraint(
                name: "check_product_stock_tracking",
                table: "products",
                sql: "stock_tracking_mode IN ('NONE','DIRECT')");

            migrationBuilder.AddCheckConstraint(
                name: "check_product_type",
                table: "products",
                sql: "product_type IN ('FOOD','DRINK','DESSERT','OTHER')");

            migrationBuilder.CreateIndex(
                name: "IX_modifier_groups_deleted_at",
                table: "modifier_groups",
                column: "deleted_at");

            migrationBuilder.CreateIndex(
                name: "IX_modifier_groups_display_order",
                table: "modifier_groups",
                column: "display_order");

            migrationBuilder.CreateIndex(
                name: "IX_modifier_groups_normalized_name",
                table: "modifier_groups",
                column: "normalized_name",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_modifiers_deleted_at",
                table: "modifiers",
                column: "deleted_at");

            migrationBuilder.CreateIndex(
                name: "IX_modifiers_display_order",
                table: "modifiers",
                column: "display_order");

            migrationBuilder.CreateIndex(
                name: "IX_modifiers_modifier_group_id",
                table: "modifiers",
                column: "modifier_group_id");

            migrationBuilder.CreateIndex(
                name: "IX_preparation_stations_code",
                table: "preparation_stations",
                column: "code",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_preparation_stations_deleted_at",
                table: "preparation_stations",
                column: "deleted_at");

            migrationBuilder.CreateIndex(
                name: "IX_preparation_stations_display_order",
                table: "preparation_stations",
                column: "display_order");

            migrationBuilder.CreateIndex(
                name: "IX_product_categories_deleted_at",
                table: "product_categories",
                column: "deleted_at");

            migrationBuilder.CreateIndex(
                name: "IX_product_categories_display_order",
                table: "product_categories",
                column: "display_order");

            migrationBuilder.CreateIndex(
                name: "IX_product_categories_normalized_name",
                table: "product_categories",
                column: "normalized_name",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_product_modifier_groups_deleted_at",
                table: "product_modifier_groups",
                column: "deleted_at");

            migrationBuilder.CreateIndex(
                name: "IX_product_modifier_groups_modifier_group_id",
                table: "product_modifier_groups",
                column: "modifier_group_id");

            migrationBuilder.CreateIndex(
                name: "IX_product_modifier_groups_product_id_modifier_group_id",
                table: "product_modifier_groups",
                columns: new[] { "product_id", "modifier_group_id" },
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_product_variants_deleted_at",
                table: "product_variants",
                column: "deleted_at");

            migrationBuilder.CreateIndex(
                name: "IX_product_variants_display_order",
                table: "product_variants",
                column: "display_order");

            migrationBuilder.CreateIndex(
                name: "IX_product_variants_product_id_sku",
                table: "product_variants",
                columns: new[] { "product_id", "sku" },
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_staff_stations_deleted_at",
                table: "staff_stations",
                column: "deleted_at");

            migrationBuilder.CreateIndex(
                name: "IX_staff_stations_station_id_user_id",
                table: "staff_stations",
                columns: new[] { "station_id", "user_id" },
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_staff_stations_user_id",
                table: "staff_stations",
                column: "user_id");

            migrationBuilder.AddForeignKey(
                name: "FK_products_preparation_stations_station_id",
                table: "products",
                column: "station_id",
                principalTable: "preparation_stations",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_products_product_categories_category_id",
                table: "products",
                column: "category_id",
                principalTable: "product_categories",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_products_preparation_stations_station_id",
                table: "products");

            migrationBuilder.DropForeignKey(
                name: "FK_products_product_categories_category_id",
                table: "products");

            migrationBuilder.DropTable(
                name: "modifiers");

            migrationBuilder.DropTable(
                name: "product_categories");

            migrationBuilder.DropTable(
                name: "product_modifier_groups");

            migrationBuilder.DropTable(
                name: "product_variants");

            migrationBuilder.DropTable(
                name: "staff_stations");

            migrationBuilder.DropTable(
                name: "modifier_groups");

            migrationBuilder.DropTable(
                name: "preparation_stations");

            migrationBuilder.DropIndex(
                name: "IX_products_category_id",
                table: "products");

            migrationBuilder.DropIndex(
                name: "IX_products_station_id",
                table: "products");

            migrationBuilder.DropCheckConstraint(
                name: "check_product_display_order",
                table: "products");

            migrationBuilder.DropCheckConstraint(
                name: "check_product_preparation_minutes",
                table: "products");

            migrationBuilder.DropCheckConstraint(
                name: "check_product_stock_tracking",
                table: "products");

            migrationBuilder.DropCheckConstraint(
                name: "check_product_type",
                table: "products");

            migrationBuilder.DropColumn(
                name: "category_id",
                table: "products");

            migrationBuilder.DropColumn(
                name: "description_kh",
                table: "products");

            migrationBuilder.DropColumn(
                name: "display_order",
                table: "products");

            migrationBuilder.DropColumn(
                name: "image_url",
                table: "products");

            migrationBuilder.DropColumn(
                name: "is_featured",
                table: "products");

            migrationBuilder.DropColumn(
                name: "name_kh",
                table: "products");

            migrationBuilder.DropColumn(
                name: "preparation_minutes",
                table: "products");

            migrationBuilder.DropColumn(
                name: "product_type",
                table: "products");

            migrationBuilder.DropColumn(
                name: "station_id",
                table: "products");

            migrationBuilder.DropColumn(
                name: "stock_tracking_mode",
                table: "products");
        }
    }
}
