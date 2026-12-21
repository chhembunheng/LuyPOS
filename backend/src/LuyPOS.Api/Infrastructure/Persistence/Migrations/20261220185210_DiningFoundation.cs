using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace LuyPOS.Api.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class DiningFoundation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "dining_areas",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    name_kh = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    normalized_name = table.Column<string>(type: "character varying(240)", maxLength: 240, nullable: false),
                    display_order = table.Column<int>(type: "integer", nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_dining_areas", x => x.id);
                    table.CheckConstraint("check_dining_area_display_order", "display_order >= 0");
                });

            migrationBuilder.CreateTable(
                name: "restaurant_tables",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    dining_area_id = table.Column<long>(type: "bigint", nullable: false),
                    number = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    display_name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    seat_capacity = table.Column<int>(type: "integer", nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false),
                    idle_state = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_restaurant_tables", x => x.id);
                    table.CheckConstraint("check_table_idle_state", "idle_state IN ('AVAILABLE','CLEANING','OUT_OF_SERVICE')");
                    table.CheckConstraint("check_table_seat_capacity", "seat_capacity BETWEEN 1 AND 50");
                    table.ForeignKey(
                        name: "FK_restaurant_tables_dining_areas_dining_area_id",
                        column: x => x.dining_area_id,
                        principalTable: "dining_areas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "table_qr_codes",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    table_id = table.Column<long>(type: "bigint", nullable: false),
                    public_token = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    revoked_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_table_qr_codes", x => x.id);
                    table.CheckConstraint("check_table_qr_token", "public_token ~ '^[A-Za-z0-9_-]{32}$'");
                    table.ForeignKey(
                        name: "FK_table_qr_codes_restaurant_tables_table_id",
                        column: x => x.table_id,
                        principalTable: "restaurant_tables",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "table_sessions",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    table_id = table.Column<long>(type: "bigint", nullable: false),
                    opened_by_user_id = table.Column<long>(type: "bigint", nullable: false),
                    closed_by_user_id = table.Column<long>(type: "bigint", nullable: true),
                    merged_into_session_id = table.Column<long>(type: "bigint", nullable: true),
                    status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    opened_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    expires_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    closed_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    pin_salt = table.Column<Guid>(type: "uuid", nullable: false),
                    pin_hash = table.Column<byte[]>(type: "bytea", nullable: false),
                    pin_expires_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    pin_window_started_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    failed_pins = table.Column<int>(type: "integer", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_table_sessions", x => x.id);
                    table.CheckConstraint("check_table_session_closed", "(status IN ('CLOSED','CANCELLED')) = (closed_at IS NOT NULL)");
                    table.CheckConstraint("check_table_session_pin_attempts", "failed_pins BETWEEN 0 AND 8");
                    table.CheckConstraint("check_table_session_status", "status IN ('OPEN','BILL_REQUESTED','CLOSED','CANCELLED')");
                    table.CheckConstraint("check_table_session_times", "expires_at > opened_at AND pin_expires_at <= expires_at");
                    table.ForeignKey(
                        name: "FK_table_sessions_restaurant_tables_table_id",
                        column: x => x.table_id,
                        principalTable: "restaurant_tables",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_table_sessions_table_sessions_merged_into_session_id",
                        column: x => x.merged_into_session_id,
                        principalTable: "table_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_table_sessions_users_closed_by_user_id",
                        column: x => x.closed_by_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_table_sessions_users_opened_by_user_id",
                        column: x => x.opened_by_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "table_session_guests",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    table_session_id = table.Column<long>(type: "bigint", nullable: false),
                    token_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    expires_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    revoked_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true, defaultValueSql: "CURRENT_TIMESTAMP"),
                    deleted_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_table_session_guests", x => x.id);
                    table.ForeignKey(
                        name: "FK_table_session_guests_table_sessions_table_session_id",
                        column: x => x.table_session_id,
                        principalTable: "table_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_dining_areas_normalized_name",
                table: "dining_areas",
                column: "normalized_name",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_restaurant_tables_dining_area_id",
                table: "restaurant_tables",
                column: "dining_area_id");

            migrationBuilder.CreateIndex(
                name: "IX_restaurant_tables_number",
                table: "restaurant_tables",
                column: "number",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_table_qr_codes_public_token",
                table: "table_qr_codes",
                column: "public_token",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_table_qr_codes_table_id",
                table: "table_qr_codes",
                column: "table_id",
                unique: true,
                filter: "revoked_at IS NULL AND deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_table_session_guests_table_session_id_expires_at",
                table: "table_session_guests",
                columns: new[] { "table_session_id", "expires_at" },
                filter: "revoked_at IS NULL AND deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_table_session_guests_token_hash",
                table: "table_session_guests",
                column: "token_hash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_table_sessions_closed_by_user_id",
                table: "table_sessions",
                column: "closed_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_table_sessions_merged_into_session_id",
                table: "table_sessions",
                column: "merged_into_session_id");

            migrationBuilder.CreateIndex(
                name: "IX_table_sessions_opened_by_user_id",
                table: "table_sessions",
                column: "opened_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_table_sessions_table_id",
                table: "table_sessions",
                column: "table_id",
                unique: true,
                filter: "status IN ('OPEN','BILL_REQUESTED')");

            migrationBuilder.CreateIndex(
                name: "IX_table_sessions_table_id_opened_at",
                table: "table_sessions",
                columns: new[] { "table_id", "opened_at" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "table_qr_codes");

            migrationBuilder.DropTable(
                name: "table_session_guests");

            migrationBuilder.DropTable(
                name: "table_sessions");

            migrationBuilder.DropTable(
                name: "restaurant_tables");

            migrationBuilder.DropTable(
                name: "dining_areas");
        }
    }
}
