-- Allow members to see all memberships for their own store (for "Mon magasin" member list)

-- Helper: check if a user belongs to a (manager, store) team without RLS recursion
CREATE OR REPLACE FUNCTION public.is_store_member(
  _store_id text,
  _manager_user_id uuid,
  _user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.store_memberships m
    WHERE m.store_id = _store_id
      AND m.manager_user_id = _manager_user_id
      AND m.member_user_id = _user_id
  );
$$;

-- store_memberships: members can view memberships of their own (manager,store)
DROP POLICY IF EXISTS "Members can view store team" ON public.store_memberships;
CREATE POLICY "Members can view store team"
ON public.store_memberships
FOR SELECT
USING (
  public.is_store_member(store_id, manager_user_id, auth.uid())
);

-- user_directory: ensure store teammates can see each other in the directory
DROP POLICY IF EXISTS "Users can view directory" ON public.user_directory;
CREATE POLICY "Users can view directory"
ON public.user_directory
FOR SELECT
USING (
  (auth.uid() = user_id)
  OR EXISTS (
    SELECT 1
    FROM public.store_memberships m
    WHERE m.manager_user_id = auth.uid()
      AND m.member_user_id = user_directory.user_id
  )
  OR EXISTS (
    SELECT 1
    FROM public.store_memberships me
    WHERE me.member_user_id = auth.uid()
      AND me.manager_user_id = user_directory.user_id
  )
  OR EXISTS (
    SELECT 1
    FROM public.store_memberships me
    JOIN public.store_memberships other
      ON other.store_id = me.store_id
     AND other.manager_user_id = me.manager_user_id
    WHERE me.member_user_id = auth.uid()
      AND other.member_user_id = user_directory.user_id
  )
);
