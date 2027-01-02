using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LuyPOS.Api.Infrastructure.Persistence.Migrations
{
    public partial class RomduolEateryIdentity : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM restaurant_settings WHERE id = 1 AND name_en = 'Nick Restaurant Demo') THEN
                        UPDATE restaurant_settings
                        SET name_en = 'Romduol Eatery',
                            name_kh = 'ភោជនីយដ្ឋានរំដួល',
                            updated_at = TIMESTAMPTZ '2026-12-29 19:00:00+00'
                        WHERE id = 1 AND name_en = 'Nick Restaurant Demo';

                        UPDATE products
                        SET sku = 'ROMDUOL-' || substring(sku from 6),
                            updated_at = TIMESTAMPTZ '2026-12-29 19:00:00+00'
                        WHERE sku LIKE 'NICK-%';

                        UPDATE invoices
                        SET brand = jsonb_set(jsonb_set(brand, '{NameEn}', to_jsonb('Romduol Eatery'::text)),
                            '{NameKh}', to_jsonb('ភោជនីយដ្ឋានរំដួល'::text)),
                            updated_at = TIMESTAMPTZ '2026-12-29 19:00:00+00'
                        WHERE brand ->> 'NameEn' = 'Nick Restaurant Demo'
                          AND brand ->> 'NameKh' = 'ភោជនីយដ្ឋាន Nick សាកល្បង';

                        INSERT INTO user_translations (user_id, language_id, first_name, last_name, created_at, updated_at)
                        SELECT u.id, l.id, 'ដារ៉ា', 'សុខ', TIMESTAMPTZ '2026-12-29 19:00:00+00', TIMESTAMPTZ '2026-12-29 19:00:00+00'
                        FROM users u
                        CROSS JOIN languages l
                        WHERE u.name = 'owner' AND l.code = 'km' AND l.deleted_at IS NULL
                          AND EXISTS (
                            SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                            WHERE ur.user_id = u.id AND ur.deleted_at IS NULL AND r.deleted_at IS NULL AND r.code = 'OWNER'
                          )
                        ON CONFLICT (user_id, language_id) WHERE deleted_at IS NULL DO NOTHING;
                    END IF;
                END $$;

                INSERT INTO role_translations (role_id, language_id, name, created_at, updated_at)
                SELECT r.id, l.id, CASE r.code WHEN 'OWNER' THEN 'ម្ចាស់ហាង' ELSE 'បុគ្គលិក' END,
                    TIMESTAMPTZ '2026-12-29 19:00:00+00', TIMESTAMPTZ '2026-12-29 19:00:00+00'
                FROM roles r CROSS JOIN languages l
                WHERE r.code IN ('OWNER', 'STAFF') AND r.deleted_at IS NULL AND l.code = 'km' AND l.deleted_at IS NULL
                ON CONFLICT (role_id, language_id) WHERE deleted_at IS NULL DO NOTHING;
                """);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE restaurant_settings
                SET name_en = 'Nick Restaurant Demo', name_kh = 'ភោជនីយដ្ឋាន Nick សាកល្បង'
                WHERE id = 1 AND name_en = 'Romduol Eatery' AND name_kh = 'ភោជនីយដ្ឋានរំដួល'
                  AND updated_at = TIMESTAMPTZ '2026-12-29 19:00:00+00';

                UPDATE products SET sku = 'NICK-' || substring(sku from 9)
                WHERE sku LIKE 'ROMDUOL-%' AND updated_at = TIMESTAMPTZ '2026-12-29 19:00:00+00';

                UPDATE invoices
                SET brand = jsonb_set(jsonb_set(brand, '{NameEn}', to_jsonb('Nick Restaurant Demo'::text)),
                    '{NameKh}', to_jsonb('ភោជនីយដ្ឋាន Nick សាកល្បង'::text))
                WHERE brand ->> 'NameEn' = 'Romduol Eatery' AND brand ->> 'NameKh' = 'ភោជនីយដ្ឋានរំដួល'
                  AND updated_at = TIMESTAMPTZ '2026-12-29 19:00:00+00';

                DELETE FROM user_translations
                WHERE first_name = 'ដារ៉ា' AND last_name = 'សុខ'
                  AND created_at = TIMESTAMPTZ '2026-12-29 19:00:00+00'
                  AND updated_at = TIMESTAMPTZ '2026-12-29 19:00:00+00';

                DELETE FROM role_translations
                WHERE name IN ('ម្ចាស់ហាង', 'បុគ្គលិក')
                  AND created_at = TIMESTAMPTZ '2026-12-29 19:00:00+00'
                  AND updated_at = TIMESTAMPTZ '2026-12-29 19:00:00+00';
                """);
        }
    }
}
