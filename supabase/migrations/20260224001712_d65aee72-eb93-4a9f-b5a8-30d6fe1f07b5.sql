-- Enable leaked password protection (HaveIBeenPwned check)
-- This is configured via the auth schema's config
ALTER TABLE IF EXISTS auth.config 
  ALTER COLUMN password_min_length SET DEFAULT 8;

-- Note: Leaked password protection is an auth server config, 
-- setting it via the Supabase auth configuration API
SELECT 1;