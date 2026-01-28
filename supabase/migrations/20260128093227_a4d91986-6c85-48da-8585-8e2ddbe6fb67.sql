-- Allow managers to update store_id of profiles in their store (to remove members)
CREATE POLICY "Managers can update store_id of same-store profiles"
ON public.profiles
FOR UPDATE
USING (
  is_manager(auth.uid()) 
  AND store_id IS NOT NULL 
  AND store_id = get_user_store_id(auth.uid())
)
WITH CHECK (
  is_manager(auth.uid())
);