using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace LuyPOS.Api.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InventoryFoundation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_order_stock_movements_employee_id",
                table: "order_stock_movements");

            migrationBuilder.DropIndex(
                name: "IX_order_stock_movements_product_id",
                table: "order_stock_movements");

            migrationBuilder.DropCheckConstraint(
                name: "check_order_stock_movement",
                table: "order_stock_movements");

            migrationBuilder.AlterColumn<long>(
                name: "order_id",
                table: "order_stock_movements",
                type: "bigint",
                nullable: true,
                oldClrType: typeof(long),
                oldType: "bigint");

            migrationBuilder.AlterColumn<long>(
                name: "employee_id",
                table: "order_stock_movements",
                type: "bigint",
                nullable: true,
                oldClrType: typeof(long),
                oldType: "bigint");

            migrationBuilder.AddColumn<string>(
                name: "product_name",
                table: "order_stock_movements",
                type: "character varying(160)",
                maxLength: 160,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<long>(
                name: "purchase_item_id",
                table: "order_stock_movements",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "reason",
                table: "order_stock_movements",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "request_key",
                table: "order_stock_movements",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "sku",
                table: "order_stock_movements",
                type: "character varying(64)",
                maxLength: 64,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "suppliers",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    name = table.Column<string>(type: "character varying(140)", maxLength: 140, nullable: false),
                    contact = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    email = table.Column<string>(type: "character varying(254)", maxLength: 254, nullable: true),
                    phone = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    address = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_suppliers", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "purchases",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    supplier_id = table.Column<long>(type: "bigint", nullable: false),
                    supplier_code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    supplier_name = table.Column<string>(type: "character varying(140)", maxLength: 140, nullable: false),
                    created_by_user_id = table.Column<long>(type: "bigint", nullable: false),
                    request_key = table.Column<Guid>(type: "uuid", nullable: false),
                    request_fingerprint = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    reference = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    purchase_date = table.Column<DateOnly>(type: "date", nullable: false),
                    notes = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    status = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    total = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    revision = table.Column<int>(type: "integer", nullable: false),
                    received_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    received_by_user_id = table.Column<long>(type: "bigint", nullable: true),
                    cancelled_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    cancelled_by_user_id = table.Column<long>(type: "bigint", nullable: true),
                    cancellation_reason = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_purchases", x => x.id);
                    table.CheckConstraint("check_purchase_state", "total >= 0 AND revision > 0 AND currency IN ('USD','KHR') AND ((status = 'DRAFT' AND received_at IS NULL AND cancelled_at IS NULL) OR (status = 'RECEIVED' AND received_at IS NOT NULL AND received_by_user_id IS NOT NULL AND cancelled_at IS NULL) OR (status = 'CANCELLED' AND cancelled_at IS NOT NULL AND cancelled_by_user_id IS NOT NULL AND received_at IS NULL))");
                    table.ForeignKey(
                        name: "FK_purchases_suppliers_supplier_id",
                        column: x => x.supplier_id,
                        principalTable: "suppliers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_purchases_users_cancelled_by_user_id",
                        column: x => x.cancelled_by_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_purchases_users_created_by_user_id",
                        column: x => x.created_by_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_purchases_users_received_by_user_id",
                        column: x => x.received_by_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "purchase_items",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    purchase_id = table.Column<long>(type: "bigint", nullable: false),
                    product_id = table.Column<long>(type: "bigint", nullable: false),
                    sku = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    product_name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    quantity = table.Column<int>(type: "integer", nullable: false),
                    unit_cost = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    total = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_purchase_items", x => x.id);
                    table.CheckConstraint("check_purchase_item_amounts", "quantity > 0 AND unit_cost >= 0 AND total >= 0");
                    table.ForeignKey(
                        name: "FK_purchase_items_products_product_id",
                        column: x => x.product_id,
                        principalTable: "products",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_purchase_items_purchases_purchase_id",
                        column: x => x.purchase_id,
                        principalTable: "purchases",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_order_stock_movements_created_at_id",
                table: "order_stock_movements",
                columns: new[] { "created_at", "id" });

            migrationBuilder.CreateIndex(
                name: "IX_order_stock_movements_employee_id_request_key",
                table: "order_stock_movements",
                columns: new[] { "employee_id", "request_key" },
                unique: true,
                filter: "request_key IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_order_stock_movements_kind_created_at_id",
                table: "order_stock_movements",
                columns: new[] { "kind", "created_at", "id" });

            migrationBuilder.CreateIndex(
                name: "IX_order_stock_movements_product_id_created_at_id",
                table: "order_stock_movements",
                columns: new[] { "product_id", "created_at", "id" });

            migrationBuilder.CreateIndex(
                name: "IX_order_stock_movements_purchase_item_id",
                table: "order_stock_movements",
                column: "purchase_item_id",
                unique: true,
                filter: "purchase_item_id IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "check_order_stock_movement",
                table: "order_stock_movements",
                sql: "balance_after >= 0 AND ((kind = 'SALE' AND quantity_change < 0 AND order_id IS NOT NULL AND order_item_id IS NULL AND purchase_item_id IS NULL) OR (kind = 'RETURN' AND quantity_change > 0 AND order_id IS NOT NULL AND order_item_id IS NOT NULL AND purchase_item_id IS NULL) OR (kind = 'PURCHASE' AND quantity_change > 0 AND purchase_item_id IS NOT NULL AND order_id IS NULL AND order_item_id IS NULL) OR (order_id IS NULL AND order_item_id IS NULL AND purchase_item_id IS NULL AND ((kind = 'OPENING' AND quantity_change >= 0) OR (kind = 'ADJUSTMENT' AND quantity_change <> 0) OR (kind IN ('DAMAGE','EXPIRED') AND quantity_change < 0))))");

            migrationBuilder.CreateIndex(
                name: "IX_purchase_items_product_id",
                table: "purchase_items",
                column: "product_id");

            migrationBuilder.CreateIndex(
                name: "IX_purchase_items_purchase_id_product_id",
                table: "purchase_items",
                columns: new[] { "purchase_id", "product_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_purchases_cancelled_by_user_id",
                table: "purchases",
                column: "cancelled_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_purchases_created_by_user_id_request_key",
                table: "purchases",
                columns: new[] { "created_by_user_id", "request_key" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_purchases_received_by_user_id",
                table: "purchases",
                column: "received_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_purchases_status_id",
                table: "purchases",
                columns: new[] { "status", "id" });

            migrationBuilder.CreateIndex(
                name: "IX_purchases_supplier_id_reference",
                table: "purchases",
                columns: new[] { "supplier_id", "reference" },
                unique: true,
                filter: "reference IS NOT NULL AND status <> 'CANCELLED'");

            migrationBuilder.CreateIndex(
                name: "IX_suppliers_code",
                table: "suppliers",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_suppliers_is_active_name",
                table: "suppliers",
                columns: new[] { "is_active", "name" });

            migrationBuilder.AddForeignKey(
                name: "FK_order_stock_movements_purchase_items_purchase_item_id",
                table: "order_stock_movements",
                column: "purchase_item_id",
                principalTable: "purchase_items",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.Sql("""
                UPDATE order_stock_movements AS movement
                SET sku = product.sku, product_name = product.name
                FROM products AS product
                WHERE product.id = movement.product_id;

                INSERT INTO order_stock_movements
                    (product_id, sku, product_name, kind, quantity_change, balance_after, reason, created_at)
                SELECT product.id, product.sku, product.name, 'OPENING',
                    COALESCE(first_movement.balance_after - first_movement.quantity_change, product.quantity_on_hand),
                    COALESCE(first_movement.balance_after - first_movement.quantity_change, product.quantity_on_hand),
                    'Inventory migration opening balance',
                    COALESCE(first_movement.created_at, product.created_at, CURRENT_TIMESTAMP) - interval '1 microsecond'
                FROM products AS product
                LEFT JOIN LATERAL (
                    SELECT id, balance_after, quantity_change, created_at
                    FROM order_stock_movements
                    WHERE product_id = product.id ORDER BY id LIMIT 1
                ) AS first_movement ON true
                WHERE first_movement.id IS NOT NULL OR (product.stock_tracking_mode = 'DIRECT' AND product.deleted_at IS NULL);

                INSERT INTO order_stock_movements
                    (product_id, sku, product_name, kind, quantity_change, balance_after, reason, created_at)
                SELECT product.id, product.sku, product.name, 'ADJUSTMENT',
                    product.quantity_on_hand - previous.balance_after, product.quantity_on_hand,
                    'Inventory migration reconciled the legacy catalog balance', CURRENT_TIMESTAMP
                FROM products AS product
                JOIN LATERAL (
                    SELECT balance_after FROM order_stock_movements
                    WHERE product_id = product.id AND kind IN ('SALE', 'RETURN') ORDER BY id DESC LIMIT 1
                ) AS previous ON true
                WHERE product.stock_tracking_mode = 'DIRECT' AND product.deleted_at IS NULL
                    AND product.quantity_on_hand <> previous.balance_after;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM suppliers) OR EXISTS (SELECT 1 FROM purchases)
                        OR EXISTS (SELECT 1 FROM order_stock_movements WHERE kind NOT IN ('SALE','RETURN') AND employee_id IS NOT NULL)
                    THEN
                        RAISE EXCEPTION 'Inventory records exist. Restore a pre-inventory backup for rollback.';
                    END IF;
                END $$;
                DELETE FROM order_stock_movements
                WHERE employee_id IS NULL AND reason IN ('Inventory migration opening balance',
                    'Inventory migration reconciled the legacy catalog balance');
                """);

            migrationBuilder.DropForeignKey(
                name: "FK_order_stock_movements_purchase_items_purchase_item_id",
                table: "order_stock_movements");

            migrationBuilder.DropTable(
                name: "purchase_items");

            migrationBuilder.DropTable(
                name: "purchases");

            migrationBuilder.DropTable(
                name: "suppliers");

            migrationBuilder.DropIndex(
                name: "IX_order_stock_movements_created_at_id",
                table: "order_stock_movements");

            migrationBuilder.DropIndex(
                name: "IX_order_stock_movements_employee_id_request_key",
                table: "order_stock_movements");

            migrationBuilder.DropIndex(
                name: "IX_order_stock_movements_kind_created_at_id",
                table: "order_stock_movements");

            migrationBuilder.DropIndex(
                name: "IX_order_stock_movements_product_id_created_at_id",
                table: "order_stock_movements");

            migrationBuilder.DropIndex(
                name: "IX_order_stock_movements_purchase_item_id",
                table: "order_stock_movements");

            migrationBuilder.DropCheckConstraint(
                name: "check_order_stock_movement",
                table: "order_stock_movements");

            migrationBuilder.DropColumn(
                name: "product_name",
                table: "order_stock_movements");

            migrationBuilder.DropColumn(
                name: "purchase_item_id",
                table: "order_stock_movements");

            migrationBuilder.DropColumn(
                name: "reason",
                table: "order_stock_movements");

            migrationBuilder.DropColumn(
                name: "request_key",
                table: "order_stock_movements");

            migrationBuilder.DropColumn(
                name: "sku",
                table: "order_stock_movements");

            migrationBuilder.AlterColumn<long>(
                name: "order_id",
                table: "order_stock_movements",
                type: "bigint",
                nullable: false,
                defaultValue: 0L,
                oldClrType: typeof(long),
                oldType: "bigint",
                oldNullable: true);

            migrationBuilder.AlterColumn<long>(
                name: "employee_id",
                table: "order_stock_movements",
                type: "bigint",
                nullable: false,
                defaultValue: 0L,
                oldClrType: typeof(long),
                oldType: "bigint",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_order_stock_movements_employee_id",
                table: "order_stock_movements",
                column: "employee_id");

            migrationBuilder.CreateIndex(
                name: "IX_order_stock_movements_product_id",
                table: "order_stock_movements",
                column: "product_id");

            migrationBuilder.AddCheckConstraint(
                name: "check_order_stock_movement",
                table: "order_stock_movements",
                sql: "balance_after >= 0 AND ((kind = 'SALE' AND quantity_change < 0 AND order_item_id IS NULL) OR (kind = 'RETURN' AND quantity_change > 0 AND order_item_id IS NOT NULL))");
        }
    }
}
