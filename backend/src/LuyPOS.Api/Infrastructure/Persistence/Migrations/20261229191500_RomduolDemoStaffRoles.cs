using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LuyPOS.Api.Infrastructure.Persistence.Migrations
{
    public partial class RomduolDemoStaffRoles : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM restaurant_settings WHERE id = 1 AND name_en = 'Romduol Eatery') THEN
                        INSERT INTO roles (code, created_at, updated_at)
                        SELECT code, TIMESTAMPTZ '2026-12-29 19:15:00+00', TIMESTAMPTZ '2026-12-29 19:15:00+00'
                        FROM (VALUES
                            ('CUSTOM_7a1926be0b324a158c6d55fa9b0f1001'),
                            ('CUSTOM_7a1926be0b324a158c6d55fa9b0f1002'),
                            ('CUSTOM_7a1926be0b324a158c6d55fa9b0f1003'),
                            ('CUSTOM_7a1926be0b324a158c6d55fa9b0f1004'),
                            ('CUSTOM_7a1926be0b324a158c6d55fa9b0f1005'),
                            ('CUSTOM_7a1926be0b324a158c6d55fa9b0f1006')
                        ) AS demo(code)
                        ON CONFLICT (code) DO NOTHING;

                        INSERT INTO role_translations (role_id, language_id, name, created_at, updated_at)
                        SELECT r.id, l.id, CASE l.code WHEN 'km' THEN demo.kh ELSE demo.en END,
                            TIMESTAMPTZ '2026-12-29 19:15:00+00', TIMESTAMPTZ '2026-12-29 19:15:00+00'
                        FROM (VALUES
                            ('CUSTOM_7a1926be0b324a158c6d55fa9b0f1001', 'Manager', 'អ្នកគ្រប់គ្រង'),
                            ('CUSTOM_7a1926be0b324a158c6d55fa9b0f1002', 'Cashier', 'បេឡាករ'),
                            ('CUSTOM_7a1926be0b324a158c6d55fa9b0f1003', 'Waiter', 'បុគ្គលិកបម្រើ'),
                            ('CUSTOM_7a1926be0b324a158c6d55fa9b0f1004', 'Kitchen', 'ចុងភៅ'),
                            ('CUSTOM_7a1926be0b324a158c6d55fa9b0f1005', 'Bartender', 'បុគ្គលិកបារ'),
                            ('CUSTOM_7a1926be0b324a158c6d55fa9b0f1006', 'Inventory Staff', 'បុគ្គលិកស្តុក')
                        ) AS demo(code, en, kh)
                        JOIN roles r ON r.code = demo.code AND r.deleted_at IS NULL
                        CROSS JOIN languages l
                        WHERE l.code IN ('en', 'km') AND l.deleted_at IS NULL
                        ON CONFLICT (role_id, language_id) WHERE deleted_at IS NULL DO NOTHING;

                        INSERT INTO user_translations (user_id, language_id, first_name, last_name, created_at, updated_at)
                        SELECT u.id, en.id, 'Dara', 'Sok', TIMESTAMPTZ '2026-12-29 19:15:00+00', TIMESTAMPTZ '2026-12-29 19:15:00+00'
                        FROM users u
                        JOIN user_translations kh ON kh.user_id = u.id AND kh.deleted_at IS NULL
                        JOIN languages km ON km.id = kh.language_id AND km.code = 'km'
                        CROSS JOIN languages en
                        WHERE u.name = 'owner' AND kh.first_name = 'ដារ៉ា' AND kh.last_name = 'សុខ'
                          AND en.code = 'en' AND en.deleted_at IS NULL
                        ON CONFLICT (user_id, language_id) WHERE deleted_at IS NULL DO NOTHING;
                    END IF;
                END $$;
                """);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                -- Remove only unused role metadata. Demo staff and operational grants are preserved.
                DELETE FROM role_translations t
                USING roles r
                WHERE t.role_id = r.id AND r.code LIKE 'CUSTOM_7a1926be0b324a158c6d55fa9b0f100%'
                  AND t.created_at = TIMESTAMPTZ '2026-12-29 19:15:00+00'
                  AND NOT EXISTS (SELECT 1 FROM user_roles ur WHERE ur.role_id = r.id)
                  AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id);

                DELETE FROM roles r
                WHERE r.code LIKE 'CUSTOM_7a1926be0b324a158c6d55fa9b0f100%'
                  AND r.created_at = TIMESTAMPTZ '2026-12-29 19:15:00+00'
                  AND NOT EXISTS (SELECT 1 FROM role_translations t WHERE t.role_id = r.id)
                  AND NOT EXISTS (SELECT 1 FROM user_roles ur WHERE ur.role_id = r.id)
                  AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id);

                DELETE FROM user_translations
                WHERE first_name = 'Dara' AND last_name = 'Sok'
                  AND created_at = TIMESTAMPTZ '2026-12-29 19:15:00+00'
                  AND updated_at = TIMESTAMPTZ '2026-12-29 19:15:00+00';
                """);
        }
    }
}
