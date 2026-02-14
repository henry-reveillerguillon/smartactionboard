
-- Drop triggers on profiles that reference the function
DROP TRIGGER IF EXISTS sync_user_directory_from_profile ON public.profiles;
DROP TRIGGER IF EXISTS trg_sync_user_directory_from_profile ON public.profiles;

-- Drop function with cascade
DROP FUNCTION IF EXISTS public.sync_user_directory_from_profile() CASCADE;

-- Drop tables
DROP TABLE IF EXISTS public.role_requests;
DROP TABLE IF EXISTS public.user_directory;
