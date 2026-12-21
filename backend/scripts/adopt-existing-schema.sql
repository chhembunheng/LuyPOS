\set ON_ERROR_STOP on

BEGIN;
SET LOCAL search_path = public, pg_catalog;

DO $$
DECLARE
    expected text;
BEGIN
    IF to_regclass('public.restaurant_settings') IS NOT NULL THEN
        RAISE EXCEPTION 'Foundation schema already exists. Use the existing migration history.';
    END IF;

    FOREACH expected IN ARRAY ARRAY[
        'languages', 'menus', 'permissions', 'products', 'roles', 'users',
        'menu_translations', 'menu_permissions', 'permission_translations', 'role_permissions',
        'role_translations', 'audit_logs', 'login_histories', 'refresh_tokens', 'user_activities',
        'user_forgot_password', 'user_otp', 'user_permissions', 'user_profiles', 'user_roles',
        'user_sessions', 'user_translations', 'audit_log_details'
    ]
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = expected AND table_type = 'BASE TABLE'
        ) THEN
            RAISE EXCEPTION 'Legacy table %.% is missing', 'public', expected;
        END IF;
    END LOOP;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'products' AND column_name = 'guid'
          AND data_type = 'uuid' AND is_nullable = 'NO'
    ) OR to_regclass('public.idx_products_guid') IS NULL THEN
        RAISE EXCEPTION 'Legacy product GUID schema requires reconciliation before adoption.';
    END IF;

    IF (
        SELECT count(*) FROM information_schema.columns
        WHERE table_schema = 'public' AND character_maximum_length = 1000 AND
              (table_name, column_name) IN (
                  ('refresh_tokens', 'token'), ('login_histories', 'user_agent'), ('audit_logs', 'user_agent')
              )
    ) <> 3 THEN
        RAISE EXCEPTION 'Legacy security column definitions require reconciliation before adoption.';
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public."__EFMigrationsHistory" (
    "MigrationId" character varying(150) PRIMARY KEY,
    "ProductVersion" character varying(32) NOT NULL
);
LOCK TABLE public."__EFMigrationsHistory" IN EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public."__EFMigrationsHistory"
        WHERE "MigrationId" <> '20261220175142_ExistingSchema'
    ) THEN
        RAISE EXCEPTION 'This database already contains other EF migrations.';
    END IF;
END $$;

INSERT INTO public."__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261220175142_ExistingSchema', '10.0.4')
ON CONFLICT ("MigrationId") DO NOTHING;

COMMIT;
