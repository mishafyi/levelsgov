-- 002-text-columns.sql — OPM's descriptions outgrow fixed lengths (a 2026-10 pay_plan runs past 200 characters), so
-- the OPM tables' character columns become text: a catalog change, no table rewrite.
-- Apply: psql "$DATABASE_URL" -f scripts/migrations/002-text-columns.sql   (idempotent)
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT table_name, column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name IN ('employment', 'accessions', 'separations')
       AND data_type = 'character varying'
  LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN %I TYPE text', r.table_name, r.column_name);
  END LOOP;
END $$;
