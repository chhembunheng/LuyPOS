using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace LuyPOS.Api.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class BranchIsolation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_suppliers_code",
                table: "suppliers");

            migrationBuilder.DropIndex(
                name: "IX_restaurant_tables_number",
                table: "restaurant_tables");

            migrationBuilder.DropIndex(
                name: "idx_products_sku_active",
                table: "products");

            migrationBuilder.DropIndex(
                name: "IX_product_categories_normalized_name",
                table: "product_categories");

            migrationBuilder.DropIndex(
                name: "IX_preparation_stations_code",
                table: "preparation_stations");

            migrationBuilder.DropIndex(
                name: "IX_modifier_groups_normalized_name",
                table: "modifier_groups");

            migrationBuilder.DropIndex(
                name: "IX_dining_areas_normalized_name",
                table: "dining_areas");

            migrationBuilder.DropIndex(
                name: "IX_cashier_shifts_employee_id",
                table: "cashier_shifts");

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "table_sessions",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "table_session_guests",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "table_qr_codes",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "suppliers",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "staff_stations",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "service_requests",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "restaurant_tables",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "refunds",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "refund_allocations",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "purchases",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "purchase_items",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "products",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "product_variants",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "product_modifier_groups",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "product_categories",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "preparation_stations",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "payments",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "payment_allocations",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "orders",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "order_transitions",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "order_stock_movements",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "order_items",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "order_item_modifiers",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "operating_expenses",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "modifiers",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "modifier_groups",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "invoices",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "invoice_items",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "dining_areas",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "cashier_shifts",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.AddColumn<long>(
                name: "branch_id",
                table: "cash_movements",
                type: "bigint",
                nullable: false,
                defaultValue: 1L);

            migrationBuilder.CreateTable(
                name: "branches",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    address = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_branches", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "employee_branches",
                columns: table => new
                {
                    user_id = table.Column<long>(type: "bigint", nullable: false),
                    branch_id = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_employee_branches", x => new { x.user_id, x.branch_id });
                    table.ForeignKey(
                        name: "FK_employee_branches_branches_branch_id",
                        column: x => x.branch_id,
                        principalTable: "branches",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_employee_branches_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.InsertData(
                table: "branches",
                columns: new[] { "id", "address", "code", "is_active", "name" },
                values: new object[] { 1L, null, "MAIN", true, "Main branch" });

            migrationBuilder.Sql("INSERT INTO employee_branches (user_id, branch_id) SELECT id, 1 FROM users");

            migrationBuilder.UpdateData(
                table: "preparation_stations",
                keyColumn: "id",
                keyValue: 1L,
                column: "branch_id",
                value: 1L);

            migrationBuilder.UpdateData(
                table: "preparation_stations",
                keyColumn: "id",
                keyValue: 2L,
                column: "branch_id",
                value: 1L);

            migrationBuilder.UpdateData(
                table: "preparation_stations",
                keyColumn: "id",
                keyValue: 3L,
                column: "branch_id",
                value: 1L);

            migrationBuilder.CreateIndex(
                name: "IX_table_sessions_branch_id",
                table: "table_sessions",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_table_session_guests_branch_id",
                table: "table_session_guests",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_table_qr_codes_branch_id",
                table: "table_qr_codes",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_suppliers_branch_id",
                table: "suppliers",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_suppliers_branch_id_code",
                table: "suppliers",
                columns: new[] { "branch_id", "code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_staff_stations_branch_id",
                table: "staff_stations",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_service_requests_branch_id",
                table: "service_requests",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_restaurant_tables_branch_id",
                table: "restaurant_tables",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_restaurant_tables_branch_id_number",
                table: "restaurant_tables",
                columns: new[] { "branch_id", "number" },
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_refunds_branch_id",
                table: "refunds",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_refund_allocations_branch_id",
                table: "refund_allocations",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_purchases_branch_id",
                table: "purchases",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_purchase_items_branch_id",
                table: "purchase_items",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "idx_products_sku_active",
                table: "products",
                columns: new[] { "branch_id", "sku" },
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_products_branch_id",
                table: "products",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_product_variants_branch_id",
                table: "product_variants",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_product_modifier_groups_branch_id",
                table: "product_modifier_groups",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_product_categories_branch_id",
                table: "product_categories",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_product_categories_branch_id_normalized_name",
                table: "product_categories",
                columns: new[] { "branch_id", "normalized_name" },
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_preparation_stations_branch_id",
                table: "preparation_stations",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_preparation_stations_branch_id_code",
                table: "preparation_stations",
                columns: new[] { "branch_id", "code" },
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_payments_branch_id",
                table: "payments",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_payment_allocations_branch_id",
                table: "payment_allocations",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_orders_branch_id",
                table: "orders",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_order_transitions_branch_id",
                table: "order_transitions",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_order_stock_movements_branch_id",
                table: "order_stock_movements",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_order_items_branch_id",
                table: "order_items",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_order_item_modifiers_branch_id",
                table: "order_item_modifiers",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_operating_expenses_branch_id",
                table: "operating_expenses",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_modifiers_branch_id",
                table: "modifiers",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_modifier_groups_branch_id",
                table: "modifier_groups",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_modifier_groups_branch_id_normalized_name",
                table: "modifier_groups",
                columns: new[] { "branch_id", "normalized_name" },
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_invoices_branch_id",
                table: "invoices",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_invoice_items_branch_id",
                table: "invoice_items",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_dining_areas_branch_id",
                table: "dining_areas",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_dining_areas_branch_id_normalized_name",
                table: "dining_areas",
                columns: new[] { "branch_id", "normalized_name" },
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_cashier_shifts_branch_id",
                table: "cashier_shifts",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_cashier_shifts_branch_id_employee_id",
                table: "cashier_shifts",
                columns: new[] { "branch_id", "employee_id" },
                unique: true,
                filter: "closed_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_cash_movements_branch_id",
                table: "cash_movements",
                column: "branch_id");

            migrationBuilder.CreateIndex(
                name: "IX_branches_code",
                table: "branches",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_employee_branches_branch_id",
                table: "employee_branches",
                column: "branch_id");

            migrationBuilder.AddForeignKey(
                name: "FK_cash_movements_branches_branch_id",
                table: "cash_movements",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_cashier_shifts_branches_branch_id",
                table: "cashier_shifts",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_dining_areas_branches_branch_id",
                table: "dining_areas",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_invoice_items_branches_branch_id",
                table: "invoice_items",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_invoices_branches_branch_id",
                table: "invoices",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_modifier_groups_branches_branch_id",
                table: "modifier_groups",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_modifiers_branches_branch_id",
                table: "modifiers",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_operating_expenses_branches_branch_id",
                table: "operating_expenses",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_order_item_modifiers_branches_branch_id",
                table: "order_item_modifiers",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_order_items_branches_branch_id",
                table: "order_items",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_order_stock_movements_branches_branch_id",
                table: "order_stock_movements",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_order_transitions_branches_branch_id",
                table: "order_transitions",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_orders_branches_branch_id",
                table: "orders",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_payment_allocations_branches_branch_id",
                table: "payment_allocations",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_payments_branches_branch_id",
                table: "payments",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_preparation_stations_branches_branch_id",
                table: "preparation_stations",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_product_categories_branches_branch_id",
                table: "product_categories",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_product_modifier_groups_branches_branch_id",
                table: "product_modifier_groups",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_product_variants_branches_branch_id",
                table: "product_variants",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_products_branches_branch_id",
                table: "products",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_purchase_items_branches_branch_id",
                table: "purchase_items",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_purchases_branches_branch_id",
                table: "purchases",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_refund_allocations_branches_branch_id",
                table: "refund_allocations",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_refunds_branches_branch_id",
                table: "refunds",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_restaurant_tables_branches_branch_id",
                table: "restaurant_tables",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_service_requests_branches_branch_id",
                table: "service_requests",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_staff_stations_branches_branch_id",
                table: "staff_stations",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_suppliers_branches_branch_id",
                table: "suppliers",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_table_qr_codes_branches_branch_id",
                table: "table_qr_codes",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_table_session_guests_branches_branch_id",
                table: "table_session_guests",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_table_sessions_branches_branch_id",
                table: "table_sessions",
                column: "branch_id",
                principalTable: "branches",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_cash_movements_branches_branch_id",
                table: "cash_movements");

            migrationBuilder.DropForeignKey(
                name: "FK_cashier_shifts_branches_branch_id",
                table: "cashier_shifts");

            migrationBuilder.DropForeignKey(
                name: "FK_dining_areas_branches_branch_id",
                table: "dining_areas");

            migrationBuilder.DropForeignKey(
                name: "FK_invoice_items_branches_branch_id",
                table: "invoice_items");

            migrationBuilder.DropForeignKey(
                name: "FK_invoices_branches_branch_id",
                table: "invoices");

            migrationBuilder.DropForeignKey(
                name: "FK_modifier_groups_branches_branch_id",
                table: "modifier_groups");

            migrationBuilder.DropForeignKey(
                name: "FK_modifiers_branches_branch_id",
                table: "modifiers");

            migrationBuilder.DropForeignKey(
                name: "FK_operating_expenses_branches_branch_id",
                table: "operating_expenses");

            migrationBuilder.DropForeignKey(
                name: "FK_order_item_modifiers_branches_branch_id",
                table: "order_item_modifiers");

            migrationBuilder.DropForeignKey(
                name: "FK_order_items_branches_branch_id",
                table: "order_items");

            migrationBuilder.DropForeignKey(
                name: "FK_order_stock_movements_branches_branch_id",
                table: "order_stock_movements");

            migrationBuilder.DropForeignKey(
                name: "FK_order_transitions_branches_branch_id",
                table: "order_transitions");

            migrationBuilder.DropForeignKey(
                name: "FK_orders_branches_branch_id",
                table: "orders");

            migrationBuilder.DropForeignKey(
                name: "FK_payment_allocations_branches_branch_id",
                table: "payment_allocations");

            migrationBuilder.DropForeignKey(
                name: "FK_payments_branches_branch_id",
                table: "payments");

            migrationBuilder.DropForeignKey(
                name: "FK_preparation_stations_branches_branch_id",
                table: "preparation_stations");

            migrationBuilder.DropForeignKey(
                name: "FK_product_categories_branches_branch_id",
                table: "product_categories");

            migrationBuilder.DropForeignKey(
                name: "FK_product_modifier_groups_branches_branch_id",
                table: "product_modifier_groups");

            migrationBuilder.DropForeignKey(
                name: "FK_product_variants_branches_branch_id",
                table: "product_variants");

            migrationBuilder.DropForeignKey(
                name: "FK_products_branches_branch_id",
                table: "products");

            migrationBuilder.DropForeignKey(
                name: "FK_purchase_items_branches_branch_id",
                table: "purchase_items");

            migrationBuilder.DropForeignKey(
                name: "FK_purchases_branches_branch_id",
                table: "purchases");

            migrationBuilder.DropForeignKey(
                name: "FK_refund_allocations_branches_branch_id",
                table: "refund_allocations");

            migrationBuilder.DropForeignKey(
                name: "FK_refunds_branches_branch_id",
                table: "refunds");

            migrationBuilder.DropForeignKey(
                name: "FK_restaurant_tables_branches_branch_id",
                table: "restaurant_tables");

            migrationBuilder.DropForeignKey(
                name: "FK_service_requests_branches_branch_id",
                table: "service_requests");

            migrationBuilder.DropForeignKey(
                name: "FK_staff_stations_branches_branch_id",
                table: "staff_stations");

            migrationBuilder.DropForeignKey(
                name: "FK_suppliers_branches_branch_id",
                table: "suppliers");

            migrationBuilder.DropForeignKey(
                name: "FK_table_qr_codes_branches_branch_id",
                table: "table_qr_codes");

            migrationBuilder.DropForeignKey(
                name: "FK_table_session_guests_branches_branch_id",
                table: "table_session_guests");

            migrationBuilder.DropForeignKey(
                name: "FK_table_sessions_branches_branch_id",
                table: "table_sessions");

            migrationBuilder.DropTable(
                name: "employee_branches");

            migrationBuilder.DropTable(
                name: "branches");

            migrationBuilder.DropIndex(
                name: "IX_table_sessions_branch_id",
                table: "table_sessions");

            migrationBuilder.DropIndex(
                name: "IX_table_session_guests_branch_id",
                table: "table_session_guests");

            migrationBuilder.DropIndex(
                name: "IX_table_qr_codes_branch_id",
                table: "table_qr_codes");

            migrationBuilder.DropIndex(
                name: "IX_suppliers_branch_id",
                table: "suppliers");

            migrationBuilder.DropIndex(
                name: "IX_suppliers_branch_id_code",
                table: "suppliers");

            migrationBuilder.DropIndex(
                name: "IX_staff_stations_branch_id",
                table: "staff_stations");

            migrationBuilder.DropIndex(
                name: "IX_service_requests_branch_id",
                table: "service_requests");

            migrationBuilder.DropIndex(
                name: "IX_restaurant_tables_branch_id",
                table: "restaurant_tables");

            migrationBuilder.DropIndex(
                name: "IX_restaurant_tables_branch_id_number",
                table: "restaurant_tables");

            migrationBuilder.DropIndex(
                name: "IX_refunds_branch_id",
                table: "refunds");

            migrationBuilder.DropIndex(
                name: "IX_refund_allocations_branch_id",
                table: "refund_allocations");

            migrationBuilder.DropIndex(
                name: "IX_purchases_branch_id",
                table: "purchases");

            migrationBuilder.DropIndex(
                name: "IX_purchase_items_branch_id",
                table: "purchase_items");

            migrationBuilder.DropIndex(
                name: "idx_products_sku_active",
                table: "products");

            migrationBuilder.DropIndex(
                name: "IX_products_branch_id",
                table: "products");

            migrationBuilder.DropIndex(
                name: "IX_product_variants_branch_id",
                table: "product_variants");

            migrationBuilder.DropIndex(
                name: "IX_product_modifier_groups_branch_id",
                table: "product_modifier_groups");

            migrationBuilder.DropIndex(
                name: "IX_product_categories_branch_id",
                table: "product_categories");

            migrationBuilder.DropIndex(
                name: "IX_product_categories_branch_id_normalized_name",
                table: "product_categories");

            migrationBuilder.DropIndex(
                name: "IX_preparation_stations_branch_id",
                table: "preparation_stations");

            migrationBuilder.DropIndex(
                name: "IX_preparation_stations_branch_id_code",
                table: "preparation_stations");

            migrationBuilder.DropIndex(
                name: "IX_payments_branch_id",
                table: "payments");

            migrationBuilder.DropIndex(
                name: "IX_payment_allocations_branch_id",
                table: "payment_allocations");

            migrationBuilder.DropIndex(
                name: "IX_orders_branch_id",
                table: "orders");

            migrationBuilder.DropIndex(
                name: "IX_order_transitions_branch_id",
                table: "order_transitions");

            migrationBuilder.DropIndex(
                name: "IX_order_stock_movements_branch_id",
                table: "order_stock_movements");

            migrationBuilder.DropIndex(
                name: "IX_order_items_branch_id",
                table: "order_items");

            migrationBuilder.DropIndex(
                name: "IX_order_item_modifiers_branch_id",
                table: "order_item_modifiers");

            migrationBuilder.DropIndex(
                name: "IX_operating_expenses_branch_id",
                table: "operating_expenses");

            migrationBuilder.DropIndex(
                name: "IX_modifiers_branch_id",
                table: "modifiers");

            migrationBuilder.DropIndex(
                name: "IX_modifier_groups_branch_id",
                table: "modifier_groups");

            migrationBuilder.DropIndex(
                name: "IX_modifier_groups_branch_id_normalized_name",
                table: "modifier_groups");

            migrationBuilder.DropIndex(
                name: "IX_invoices_branch_id",
                table: "invoices");

            migrationBuilder.DropIndex(
                name: "IX_invoice_items_branch_id",
                table: "invoice_items");

            migrationBuilder.DropIndex(
                name: "IX_dining_areas_branch_id",
                table: "dining_areas");

            migrationBuilder.DropIndex(
                name: "IX_dining_areas_branch_id_normalized_name",
                table: "dining_areas");

            migrationBuilder.DropIndex(
                name: "IX_cashier_shifts_branch_id",
                table: "cashier_shifts");

            migrationBuilder.DropIndex(
                name: "IX_cashier_shifts_branch_id_employee_id",
                table: "cashier_shifts");

            migrationBuilder.DropIndex(
                name: "IX_cash_movements_branch_id",
                table: "cash_movements");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "table_sessions");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "table_session_guests");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "table_qr_codes");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "suppliers");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "staff_stations");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "service_requests");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "restaurant_tables");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "refunds");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "refund_allocations");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "purchases");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "purchase_items");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "products");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "product_variants");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "product_modifier_groups");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "product_categories");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "preparation_stations");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "payments");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "payment_allocations");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "orders");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "order_transitions");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "order_stock_movements");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "order_items");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "order_item_modifiers");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "operating_expenses");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "modifiers");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "modifier_groups");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "invoices");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "invoice_items");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "dining_areas");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "cashier_shifts");

            migrationBuilder.DropColumn(
                name: "branch_id",
                table: "cash_movements");

            migrationBuilder.CreateIndex(
                name: "IX_suppliers_code",
                table: "suppliers",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_restaurant_tables_number",
                table: "restaurant_tables",
                column: "number",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "idx_products_sku_active",
                table: "products",
                column: "sku",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_product_categories_normalized_name",
                table: "product_categories",
                column: "normalized_name",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_preparation_stations_code",
                table: "preparation_stations",
                column: "code",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_modifier_groups_normalized_name",
                table: "modifier_groups",
                column: "normalized_name",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_dining_areas_normalized_name",
                table: "dining_areas",
                column: "normalized_name",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_cashier_shifts_employee_id",
                table: "cashier_shifts",
                column: "employee_id",
                unique: true,
                filter: "closed_at IS NULL");
        }
    }
}
