using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace LuyPOS.Api.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class FulfillmentFoundation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "check_order_status",
                table: "orders");

            migrationBuilder.DropIndex(
                name: "IX_order_items_station_id",
                table: "order_items");

            migrationBuilder.AddColumn<decimal>(
                name: "adjusted_service_charge",
                table: "orders",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "adjusted_subtotal",
                table: "orders",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "adjusted_tax",
                table: "orders",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "adjusted_total",
                table: "orders",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "confirmed_at",
                table: "orders",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "cancellation_reason",
                table: "order_items",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "preparation_minutes",
                table: "order_items",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "preparing_at",
                table: "order_items",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ready_at",
                table: "order_items",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "served_at",
                table: "order_items",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "order_stock_movements",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    product_id = table.Column<long>(type: "bigint", nullable: false),
                    order_id = table.Column<long>(type: "bigint", nullable: false),
                    order_item_id = table.Column<long>(type: "bigint", nullable: true),
                    employee_id = table.Column<long>(type: "bigint", nullable: false),
                    kind = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    quantity_change = table.Column<int>(type: "integer", nullable: false),
                    balance_after = table.Column<int>(type: "integer", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_order_stock_movements", x => x.id);
                    table.CheckConstraint("check_order_stock_movement", "balance_after >= 0 AND ((kind = 'SALE' AND quantity_change < 0 AND order_item_id IS NULL) OR (kind = 'RETURN' AND quantity_change > 0 AND order_item_id IS NOT NULL))");
                    table.ForeignKey(
                        name: "FK_order_stock_movements_order_items_order_item_id",
                        column: x => x.order_item_id,
                        principalTable: "order_items",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_order_stock_movements_orders_order_id",
                        column: x => x.order_id,
                        principalTable: "orders",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_order_stock_movements_products_product_id",
                        column: x => x.product_id,
                        principalTable: "products",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_order_stock_movements_users_employee_id",
                        column: x => x.employee_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "order_transitions",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    order_id = table.Column<long>(type: "bigint", nullable: false),
                    order_item_id = table.Column<long>(type: "bigint", nullable: true),
                    employee_id = table.Column<long>(type: "bigint", nullable: true),
                    status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    reason = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_order_transitions", x => x.id);
                    table.ForeignKey(
                        name: "FK_order_transitions_order_items_order_item_id",
                        column: x => x.order_item_id,
                        principalTable: "order_items",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_order_transitions_orders_order_id",
                        column: x => x.order_id,
                        principalTable: "orders",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_order_transitions_users_employee_id",
                        column: x => x.employee_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "service_requests",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    table_session_id = table.Column<long>(type: "bigint", nullable: false),
                    guest_id = table.Column<long>(type: "bigint", nullable: false),
                    kind = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    note = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    acknowledged_by_user_id = table.Column<long>(type: "bigint", nullable: true),
                    handled_by_user_id = table.Column<long>(type: "bigint", nullable: true),
                    acknowledged_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    finished_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_service_requests", x => x.id);
                    table.ForeignKey(
                        name: "FK_service_requests_table_session_guests_guest_id",
                        column: x => x.guest_id,
                        principalTable: "table_session_guests",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_service_requests_table_sessions_table_session_id",
                        column: x => x.table_session_id,
                        principalTable: "table_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_service_requests_users_acknowledged_by_user_id",
                        column: x => x.acknowledged_by_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_service_requests_users_handled_by_user_id",
                        column: x => x.handled_by_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.AddCheckConstraint(
                name: "check_order_status",
                table: "orders",
                sql: "status IN ('PENDING','CONFIRMED','PREPARING','READY','SERVED','COMPLETED','REJECTED','CANCELLED')");

            migrationBuilder.CreateIndex(
                name: "IX_order_items_station_id_status",
                table: "order_items",
                columns: new[] { "station_id", "status" });

            migrationBuilder.CreateIndex(
                name: "IX_order_stock_movements_employee_id",
                table: "order_stock_movements",
                column: "employee_id");

            migrationBuilder.CreateIndex(
                name: "IX_order_stock_movements_order_id_product_id",
                table: "order_stock_movements",
                columns: new[] { "order_id", "product_id" },
                unique: true,
                filter: "kind = 'SALE'");

            migrationBuilder.CreateIndex(
                name: "IX_order_stock_movements_order_item_id",
                table: "order_stock_movements",
                column: "order_item_id",
                unique: true,
                filter: "kind = 'RETURN'");

            migrationBuilder.CreateIndex(
                name: "IX_order_stock_movements_product_id",
                table: "order_stock_movements",
                column: "product_id");

            migrationBuilder.CreateIndex(
                name: "IX_order_transitions_employee_id",
                table: "order_transitions",
                column: "employee_id");

            migrationBuilder.CreateIndex(
                name: "IX_order_transitions_order_id",
                table: "order_transitions",
                column: "order_id");

            migrationBuilder.CreateIndex(
                name: "IX_order_transitions_order_item_id",
                table: "order_transitions",
                column: "order_item_id");

            migrationBuilder.CreateIndex(
                name: "IX_service_requests_acknowledged_by_user_id",
                table: "service_requests",
                column: "acknowledged_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_service_requests_guest_id",
                table: "service_requests",
                column: "guest_id");

            migrationBuilder.CreateIndex(
                name: "IX_service_requests_handled_by_user_id",
                table: "service_requests",
                column: "handled_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_service_requests_status_id",
                table: "service_requests",
                columns: new[] { "status", "id" });

            migrationBuilder.CreateIndex(
                name: "IX_service_requests_table_session_id_kind",
                table: "service_requests",
                columns: new[] { "table_session_id", "kind" },
                unique: true,
                filter: "status IN ('PENDING','ACKNOWLEDGED') AND deleted_at IS NULL");

            migrationBuilder.Sql("""
                UPDATE orders SET confirmed_at = COALESCE(created_at, CURRENT_TIMESTAMP) WHERE status = 'CONFIRMED';
                UPDATE order_items AS i SET preparation_minutes = p.preparation_minutes
                FROM products AS p WHERE i.product_id = p.id;
                UPDATE order_items SET station_id = (
                    SELECT id FROM preparation_stations WHERE kind = 'KITCHEN'
                    ORDER BY (is_active AND deleted_at IS NULL) DESC, display_order, id LIMIT 1
                ) WHERE status = 'CONFIRMED' AND station_id IS NULL;
                INSERT INTO order_transitions (order_id, status, created_at)
                SELECT id, status, COALESCE(created_at, CURRENT_TIMESTAMP) FROM orders WHERE deleted_at IS NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "order_stock_movements");

            migrationBuilder.DropTable(
                name: "order_transitions");

            migrationBuilder.DropTable(
                name: "service_requests");

            migrationBuilder.DropCheckConstraint(
                name: "check_order_status",
                table: "orders");

            migrationBuilder.DropIndex(
                name: "IX_order_items_station_id_status",
                table: "order_items");

            migrationBuilder.DropColumn(
                name: "adjusted_service_charge",
                table: "orders");

            migrationBuilder.DropColumn(
                name: "adjusted_subtotal",
                table: "orders");

            migrationBuilder.DropColumn(
                name: "adjusted_tax",
                table: "orders");

            migrationBuilder.DropColumn(
                name: "adjusted_total",
                table: "orders");

            migrationBuilder.DropColumn(
                name: "confirmed_at",
                table: "orders");

            migrationBuilder.DropColumn(
                name: "cancellation_reason",
                table: "order_items");

            migrationBuilder.DropColumn(
                name: "preparation_minutes",
                table: "order_items");

            migrationBuilder.DropColumn(
                name: "preparing_at",
                table: "order_items");

            migrationBuilder.DropColumn(
                name: "ready_at",
                table: "order_items");

            migrationBuilder.DropColumn(
                name: "served_at",
                table: "order_items");

            migrationBuilder.AddCheckConstraint(
                name: "check_order_status",
                table: "orders",
                sql: "status IN ('PENDING','CONFIRMED','REJECTED')");

            migrationBuilder.CreateIndex(
                name: "IX_order_items_station_id",
                table: "order_items",
                column: "station_id");
        }
    }
}
