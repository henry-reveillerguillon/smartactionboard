-- Fix RLS so managers can set store_id to NULL when removing a member
-- (the previous WITH CHECK was too permissive in theory, but we make it explicit and consistent)
ALTER POLICY "Managers can update store_id of same-store profiles"
ON public.profiles
USING (
  public.is_manager(auth.uid())
  AND store_id = public.get_user_store_id(auth.uid())
)
WITH CHECK (
  public.is_manager(auth.uid())
  AND (
    store_id IS NULL
    OR store_id = public.get_user_store_id(auth.uid())
  )
);
