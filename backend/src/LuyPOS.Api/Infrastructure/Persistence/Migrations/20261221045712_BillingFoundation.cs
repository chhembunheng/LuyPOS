using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace LuyPOS.Api.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class BillingFoundation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<long>(
                name: "guest_id",
                table: "orders",
                type: "bigint",
                nullable: true,
                oldClrType: typeof(long),
                oldType: "bigint");

            migrationBuilder.AddColumn<long>(
                name: "entered_by_user_id",
                table: "orders",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "invoices",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    table_session_id = table.Column<long>(type: "bigint", nullable: false),
                    issued_by_user_id = table.Column<long>(type: "bigint", nullable: false),
                    cashier = table.Column<string>(type: "text", nullable: false),
                    table_number = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    usd_to_khr_rate = table.Column<decimal>(type: "numeric(11,4)", precision: 11, scale: 4, nullable: false),
                    brand = table.Column<string>(type: "jsonb", nullable: false),
                    subtotal = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    discount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    discount_reason = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    tax = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    service_charge = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    total = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    checked_out_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    checked_out_by_user_id = table.Column<long>(type: "bigint", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_invoices", x => x.id);
                    table.CheckConstraint("check_invoice_currency", "currency IN ('USD','KHR') AND usd_to_khr_rate > 0");
                    table.CheckConstraint("check_invoice_total", "subtotal >= discount AND discount >= 0 AND tax >= 0 AND service_charge >= 0 AND total = subtotal - discount + tax + service_charge");
                    table.ForeignKey(
                        name: "FK_invoices_table_sessions_table_session_id",
                        column: x => x.table_session_id,
                        principalTable: "table_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_invoices_users_checked_out_by_user_id",
                        column: x => x.checked_out_by_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_invoices_users_issued_by_user_id",
                        column: x => x.issued_by_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "invoice_items",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    invoice_id = table.Column<long>(type: "bigint", nullable: false),
                    order_id = table.Column<long>(type: "bigint", nullable: false),
                    order_item_id = table.Column<long>(type: "bigint", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    name_kh = table.Column<string>(type: "text", nullable: true),
                    variant = table.Column<string>(type: "text", nullable: true),
                    variant_kh = table.Column<string>(type: "text", nullable: true),
                    modifiers = table.Column<string[]>(type: "text[]", nullable: false),
                    quantity = table.Column<int>(type: "integer", nullable: false),
                    unit_price = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    subtotal = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    discount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    tax = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    service_charge = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    total = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_invoice_items", x => x.id);
                    table.CheckConstraint("check_invoice_item_total", "quantity > 0 AND unit_price >= 0 AND subtotal >= discount AND discount >= 0 AND tax >= 0 AND service_charge >= 0 AND total = subtotal - discount + tax + service_charge");
                    table.ForeignKey(
                        name: "FK_invoice_items_invoices_invoice_id",
                        column: x => x.invoice_id,
                        principalTable: "invoices",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_invoice_items_order_items_order_item_id",
                        column: x => x.order_item_id,
                        principalTable: "order_items",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_invoice_items_orders_order_id",
                        column: x => x.order_id,
                        principalTable: "orders",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "payments",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    invoice_id = table.Column<long>(type: "bigint", nullable: false),
                    employee_id = table.Column<long>(type: "bigint", nullable: false),
                    cashier = table.Column<string>(type: "text", nullable: false),
                    request_key = table.Column<Guid>(type: "uuid", nullable: false),
                    request_fingerprint = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    method = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    status = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    tender_currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    received = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    change = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    reference = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_payments", x => x.id);
                    table.CheckConstraint("check_payment_amounts", "amount > 0 AND received >= 0 AND change >= 0 AND change <= received");
                    table.CheckConstraint("check_payment_tender", "tender_currency IN ('USD','KHR') AND method IN ('CASH_USD','CASH_KHR','KHQR','BANK_TRANSFER','OTHER') AND status IN ('PENDING','SUCCESS','FAILED','CANCELLED')");
                    table.ForeignKey(
                        name: "FK_payments_invoices_invoice_id",
                        column: x => x.invoice_id,
                        principalTable: "invoices",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_payments_users_employee_id",
                        column: x => x.employee_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "payment_allocations",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    payment_id = table.Column<long>(type: "bigint", nullable: false),
                    invoice_item_id = table.Column<long>(type: "bigint", nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_payment_allocations", x => x.id);
                    table.CheckConstraint("check_payment_allocation_amount", "amount > 0");
                    table.ForeignKey(
                        name: "FK_payment_allocations_invoice_items_invoice_item_id",
                        column: x => x.invoice_item_id,
                        principalTable: "invoice_items",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_payment_allocations_payments_payment_id",
                        column: x => x.payment_id,
                        principalTable: "payments",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "refunds",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    payment_id = table.Column<long>(type: "bigint", nullable: false),
                    employee_id = table.Column<long>(type: "bigint", nullable: false),
                    cashier = table.Column<string>(type: "text", nullable: false),
                    request_key = table.Column<Guid>(type: "uuid", nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    tender_amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    reason = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    reference = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_refunds", x => x.id);
                    table.CheckConstraint("check_refund_amounts", "amount > 0 AND tender_amount > 0");
                    table.ForeignKey(
                        name: "FK_refunds_payments_payment_id",
                        column: x => x.payment_id,
                        principalTable: "payments",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_refunds_users_employee_id",
                        column: x => x.employee_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "refund_allocations",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    refund_id = table.Column<long>(type: "bigint", nullable: false),
                    invoice_item_id = table.Column<long>(type: "bigint", nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_refund_allocations", x => x.id);
                    table.CheckConstraint("check_refund_allocation_amount", "amount > 0");
                    table.ForeignKey(
                        name: "FK_refund_allocations_invoice_items_invoice_item_id",
                        column: x => x.invoice_item_id,
                        principalTable: "invoice_items",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_refund_allocations_refunds_refund_id",
                        column: x => x.refund_id,
                        principalTable: "refunds",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_orders_entered_by_user_id_idempotency_key",
                table: "orders",
                columns: new[] { "entered_by_user_id", "idempotency_key" },
                unique: true);

            migrationBuilder.AddCheckConstraint(
                name: "check_order_source_actor",
                table: "orders",
                sql: "(source = 'QR_CODE' AND guest_id IS NOT NULL AND entered_by_user_id IS NULL) OR (source = 'STAFF_POS' AND guest_id IS NULL AND entered_by_user_id IS NOT NULL)");

            migrationBuilder.CreateIndex(
                name: "IX_invoice_items_invoice_id",
                table: "invoice_items",
                column: "invoice_id");

            migrationBuilder.CreateIndex(
                name: "IX_invoice_items_order_id",
                table: "invoice_items",
                column: "order_id");

            migrationBuilder.CreateIndex(
                name: "IX_invoice_items_order_item_id",
                table: "invoice_items",
                column: "order_item_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_invoices_checked_out_by_user_id",
                table: "invoices",
                column: "checked_out_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_invoices_issued_by_user_id",
                table: "invoices",
                column: "issued_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_invoices_table_session_id",
                table: "invoices",
                column: "table_session_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_payment_allocations_invoice_item_id",
                table: "payment_allocations",
                column: "invoice_item_id");

            migrationBuilder.CreateIndex(
                name: "IX_payment_allocations_payment_id_invoice_item_id",
                table: "payment_allocations",
                columns: new[] { "payment_id", "invoice_item_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_payments_employee_id",
                table: "payments",
                column: "employee_id");

            migrationBuilder.CreateIndex(
                name: "IX_payments_invoice_id_request_key",
                table: "payments",
                columns: new[] { "invoice_id", "request_key" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_payments_method_reference",
                table: "payments",
                columns: new[] { "method", "reference" },
                unique: true,
                filter: "status = 'SUCCESS' AND method IN ('KHQR','BANK_TRANSFER') AND reference IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_refund_allocations_invoice_item_id",
                table: "refund_allocations",
                column: "invoice_item_id");

            migrationBuilder.CreateIndex(
                name: "IX_refund_allocations_refund_id_invoice_item_id",
                table: "refund_allocations",
                columns: new[] { "refund_id", "invoice_item_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_refunds_employee_id",
                table: "refunds",
                column: "employee_id");

            migrationBuilder.CreateIndex(
                name: "IX_refunds_payment_id_request_key",
                table: "refunds",
                columns: new[] { "payment_id", "request_key" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_refunds_reference",
                table: "refunds",
                column: "reference");

            migrationBuilder.AddForeignKey(
                name: "FK_orders_users_entered_by_user_id",
                table: "orders",
                column: "entered_by_user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM invoices) OR EXISTS (SELECT 1 FROM orders WHERE source = 'STAFF_POS') THEN
                        RAISE EXCEPTION 'Billing records or manual orders exist. Restore a pre-billing backup for rollback.';
                    END IF;
                END $$;
                """);

            migrationBuilder.DropForeignKey(
                name: "FK_orders_users_entered_by_user_id",
                table: "orders");

            migrationBuilder.DropTable(
                name: "payment_allocations");

            migrationBuilder.DropTable(
                name: "refund_allocations");

            migrationBuilder.DropTable(
                name: "invoice_items");

            migrationBuilder.DropTable(
                name: "refunds");

            migrationBuilder.DropTable(
                name: "payments");

            migrationBuilder.DropTable(
                name: "invoices");

            migrationBuilder.DropIndex(
                name: "IX_orders_entered_by_user_id_idempotency_key",
                table: "orders");

            migrationBuilder.DropCheckConstraint(
                name: "check_order_source_actor",
                table: "orders");

            migrationBuilder.DropColumn(
                name: "entered_by_user_id",
                table: "orders");

            migrationBuilder.AlterColumn<long>(
                name: "guest_id",
                table: "orders",
                type: "bigint",
                nullable: false,
                defaultValue: 0L,
                oldClrType: typeof(long),
                oldType: "bigint",
                oldNullable: true);
        }
    }
}
