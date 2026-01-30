-- Fix RLS policy mode for profiles UPDATE.
-- Current policies appear to be RESTRICTIVE (Permissive: No), which causes AND-combination and blocks managers updating other users.
-- We drop and recreate them as PERMISSIVE (default) with correct conditions.

BEGIN;

-- Recreate: Users can update their own profile (PERMISSIVE)
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Recreate: Managers can update store_id of same-store profiles (PERMISSIVE)
DROP POLICY IF EXISTS "Managers can update store_id of same-store profiles" ON public.profiles;
CREATE POLICY "Managers can update store_id of same-store profiles"
ON public.profiles
FOR UPDATE
TO authenticated
USING (
  public.is_manager(auth.uid())
  AND (
    -- allow managing unassigned users (assign them)
    store_id IS NULL
    -- or managing users already in manager's store (unassign/reassign within store)
    OR store_id = public.get_user_store_id(auth.uid())
  )
)
WITH CHECK (
  public.is_manager(auth.uid())
  AND (
    -- allow unassigning
    store_id IS NULL
    -- or keeping/setting to manager's store
    OR store_id = public.get_user_store_id(auth.uid())
  )
);

COMMIT;