using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace LuyPOS.Api.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class FinanceOperations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "cashier_shifts",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    employee_id = table.Column<long>(type: "bigint", nullable: false),
                    cashier = table.Column<string>(type: "text", nullable: false),
                    request_key = table.Column<Guid>(type: "uuid", nullable: false),
                    opened_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    closed_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    opening_usd = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    opening_khr = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    actual_usd = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    actual_khr = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    expected_usd = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    expected_khr = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    closing_note = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_cashier_shifts", x => x.id);
                    table.CheckConstraint("check_shift_counts", "opening_usd >= 0 AND opening_khr >= 0 AND (closed_at IS NULL OR (actual_usd IS NOT NULL AND actual_usd >= 0 AND actual_khr IS NOT NULL AND actual_khr >= 0 AND expected_usd IS NOT NULL AND expected_khr IS NOT NULL))");
                    table.ForeignKey(
                        name: "FK_cashier_shifts_users_employee_id",
                        column: x => x.employee_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "operating_expenses",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    employee_id = table.Column<long>(type: "bigint", nullable: false),
                    request_key = table.Column<Guid>(type: "uuid", nullable: false),
                    fingerprint = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    category = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    business_day = table.Column<DateOnly>(type: "date", nullable: false),
                    currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    description = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    reference = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    shift_id = table.Column<long>(type: "bigint", nullable: true),
                    voided_by_user_id = table.Column<long>(type: "bigint", nullable: true),
                    voided_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    void_reason = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_operating_expenses", x => x.id);
                    table.CheckConstraint("check_operating_expense", "amount > 0 AND currency IN ('USD','KHR')");
                    table.ForeignKey(
                        name: "FK_operating_expenses_cashier_shifts_shift_id",
                        column: x => x.shift_id,
                        principalTable: "cashier_shifts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_operating_expenses_users_employee_id",
                        column: x => x.employee_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_operating_expenses_users_voided_by_user_id",
                        column: x => x.voided_by_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "cash_movements",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    shift_id = table.Column<long>(type: "bigint", nullable: false),
                    employee_id = table.Column<long>(type: "bigint", nullable: false),
                    request_key = table.Column<Guid>(type: "uuid", nullable: true),
                    payment_id = table.Column<long>(type: "bigint", nullable: true),
                    refund_id = table.Column<long>(type: "bigint", nullable: true),
                    expense_id = table.Column<long>(type: "bigint", nullable: true),
                    kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    reason = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_cash_movements", x => x.id);
                    table.CheckConstraint("check_cash_movement", "currency IN ('USD','KHR') AND ((kind IN ('IN','SALE','EXPENSE_REVERSAL') AND amount > 0) OR (kind IN ('OUT','REFUND','EXPENSE') AND amount < 0))");
                    table.ForeignKey(
                        name: "FK_cash_movements_cashier_shifts_shift_id",
                        column: x => x.shift_id,
                        principalTable: "cashier_shifts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_cash_movements_operating_expenses_expense_id",
                        column: x => x.expense_id,
                        principalTable: "operating_expenses",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_cash_movements_payments_payment_id",
                        column: x => x.payment_id,
                        principalTable: "payments",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_cash_movements_refunds_refund_id",
                        column: x => x.refund_id,
                        principalTable: "refunds",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_cash_movements_users_employee_id",
                        column: x => x.employee_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_refunds_created_at",
                table: "refunds",
                column: "created_at");

            migrationBuilder.CreateIndex(
                name: "IX_payments_created_at",
                table: "payments",
                column: "created_at");

            migrationBuilder.CreateIndex(
                name: "IX_invoices_checked_out_at",
                table: "invoices",
                column: "checked_out_at");

            migrationBuilder.CreateIndex(
                name: "IX_cash_movements_employee_id_request_key",
                table: "cash_movements",
                columns: new[] { "employee_id", "request_key" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_cash_movements_expense_id_kind",
                table: "cash_movements",
                columns: new[] { "expense_id", "kind" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_cash_movements_payment_id",
                table: "cash_movements",
                column: "payment_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_cash_movements_refund_id",
                table: "cash_movements",
                column: "refund_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_cash_movements_shift_id",
                table: "cash_movements",
                column: "shift_id");

            migrationBuilder.CreateIndex(
                name: "IX_cashier_shifts_employee_id",
                table: "cashier_shifts",
                column: "employee_id",
                unique: true,
                filter: "closed_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_cashier_shifts_employee_id_request_key",
                table: "cashier_shifts",
                columns: new[] { "employee_id", "request_key" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_cashier_shifts_opened_at",
                table: "cashier_shifts",
                column: "opened_at");

            migrationBuilder.CreateIndex(
                name: "IX_operating_expenses_business_day_category",
                table: "operating_expenses",
                columns: new[] { "business_day", "category" });

            migrationBuilder.CreateIndex(
                name: "IX_operating_expenses_employee_id_request_key",
                table: "operating_expenses",
                columns: new[] { "employee_id", "request_key" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_operating_expenses_shift_id",
                table: "operating_expenses",
                column: "shift_id");

            migrationBuilder.CreateIndex(
                name: "IX_operating_expenses_voided_by_user_id",
                table: "operating_expenses",
                column: "voided_by_user_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM cashier_shifts) OR EXISTS (SELECT 1 FROM operating_expenses) THEN
                        RAISE EXCEPTION 'Finance records exist. Restore a pre-finance backup for rollback.';
                    END IF;
                END $$;
                """);

            migrationBuilder.DropTable(
                name: "cash_movements");

            migrationBuilder.DropTable(
                name: "operating_expenses");

            migrationBuilder.DropTable(
                name: "cashier_shifts");

            migrationBuilder.DropIndex(
                name: "IX_refunds_created_at",
                table: "refunds");

            migrationBuilder.DropIndex(
                name: "IX_payments_created_at",
                table: "payments");

            migrationBuilder.DropIndex(
                name: "IX_invoices_checked_out_at",
                table: "invoices");
        }
    }
}
