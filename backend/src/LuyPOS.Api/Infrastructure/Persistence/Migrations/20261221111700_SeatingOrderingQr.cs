using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LuyPOS.Api.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SeatingOrderingQr : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "check_table_session_pin_attempts",
                table: "table_sessions");

            migrationBuilder.DropCheckConstraint(
                name: "check_table_session_times",
                table: "table_sessions");

            migrationBuilder.DropColumn(
                name: "failed_pins",
                table: "table_sessions");

            migrationBuilder.DropColumn(
                name: "pin_expires_at",
                table: "table_sessions");

            migrationBuilder.DropColumn(
                name: "pin_hash",
                table: "table_sessions");

            migrationBuilder.DropColumn(
                name: "pin_salt",
                table: "table_sessions");

            migrationBuilder.DropColumn(
                name: "pin_window_started_at",
                table: "table_sessions");

            migrationBuilder.AddColumn<string>(
                name: "ordering_token",
                table: "table_sessions",
                type: "character varying(32)",
                maxLength: 32,
                nullable: true);

            migrationBuilder.Sql("""
                UPDATE table_sessions
                SET ordering_token = replace(gen_random_uuid()::text, '-', '')
                WHERE status = 'OPEN' AND deleted_at IS NULL AND expires_at > CURRENT_TIMESTAMP
                """);

            migrationBuilder.CreateIndex(
                name: "IX_table_sessions_ordering_token",
                table: "table_sessions",
                column: "ordering_token",
                unique: true);

            migrationBuilder.AddCheckConstraint(
                name: "check_table_session_ordering_token",
                table: "table_sessions",
                sql: "ordering_token ~ '^[A-Za-z0-9_-]{32}$'");

            migrationBuilder.AddCheckConstraint(
                name: "check_table_session_times",
                table: "table_sessions",
                sql: "expires_at > opened_at");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_table_sessions_ordering_token",
                table: "table_sessions");

            migrationBuilder.DropCheckConstraint(
                name: "check_table_session_ordering_token",
                table: "table_sessions");

            migrationBuilder.DropCheckConstraint(
                name: "check_table_session_times",
                table: "table_sessions");

            migrationBuilder.DropColumn(
                name: "ordering_token",
                table: "table_sessions");

            migrationBuilder.AddColumn<int>(
                name: "failed_pins",
                table: "table_sessions",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTime>(
                name: "pin_expires_at",
                table: "table_sessions",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));

            migrationBuilder.AddColumn<byte[]>(
                name: "pin_hash",
                table: "table_sessions",
                type: "bytea",
                nullable: false,
                defaultValue: new byte[0]);

            migrationBuilder.AddColumn<Guid>(
                name: "pin_salt",
                table: "table_sessions",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<DateTime>(
                name: "pin_window_started_at",
                table: "table_sessions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "check_table_session_pin_attempts",
                table: "table_sessions",
                sql: "failed_pins BETWEEN 0 AND 8");

            migrationBuilder.AddCheckConstraint(
                name: "check_table_session_times",
                table: "table_sessions",
                sql: "expires_at > opened_at AND pin_expires_at <= expires_at");
        }
    }
}
