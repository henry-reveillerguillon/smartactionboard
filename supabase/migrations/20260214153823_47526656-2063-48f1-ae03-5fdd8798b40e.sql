
-- 1. Drop the is_store_member function with CASCADE (drops dependent RLS policy)
DROP FUNCTION IF EXISTS public.is_store_member(_store_id text, _manager_user_id uuid, _user_id uuid) CASCADE;

-- 2. Drop the store_memberships table with CASCADE
DROP TABLE IF EXISTS public.store_memberships CASCADE;
