-- Tighten access to user_directory so users can only see themselves and their team/store.
-- This prevents any authenticated user from enumerating all user IDs + display names.

DROP POLICY IF EXISTS "Users can view directory" ON public.user_directory;

CREATE POLICY "Users can view directory"
ON public.user_directory
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1
    FROM public.store_memberships m
    WHERE m.manager_user_id = auth.uid()
      AND m.member_user_id = user_directory.user_id
  )
  OR EXISTS (
    -- Member can see their own manager
    SELECT 1
    FROM public.store_memberships me
    WHERE me.member_user_id = auth.uid()
      AND me.manager_user_id = user_directory.user_id
  )
  OR EXISTS (
    -- Members can see teammates in same store (under the same manager)
    SELECT 1
    FROM public.store_memberships me
    JOIN public.store_memberships other
      ON other.store_id = me.store_id
     AND other.manager_user_id = me.manager_user_id
    WHERE me.member_user_id = auth.uid()
      AND other.member_user_id = user_directory.user_id
  )
);

-- Performance helpers
CREATE INDEX IF NOT EXISTS idx_store_memberships_manager_member
  ON public.store_memberships(manager_user_id, member_user_id);

CREATE INDEX IF NOT EXISTS idx_store_memberships_store_manager_member
  ON public.store_memberships(store_id, manager_user_id, member_user_id);
