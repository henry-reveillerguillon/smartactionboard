-- Recreate pg_net extension in 'extensions' schema (linter: extension_in_public)
-- NOTE: pg_net does not support ALTER EXTENSION ... SET SCHEMA, so we drop & recreate.
CREATE SCHEMA IF NOT EXISTS extensions;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname='pg_net') THEN
    DROP EXTENSION pg_net;
  END IF;
END
$$;

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;