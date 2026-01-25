-- Allow managers to view profiles of users in the same store
CREATE POLICY "Managers can view same-store profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  -- User can always see their own profile
  auth.uid() = user_id
  OR
  -- Managers can see profiles of users in the same store
  (
    is_manager(auth.uid())
    AND store_id IS NOT NULL
    AND store_id = (
      SELECT p.store_id 
      FROM public.profiles p 
      WHERE p.user_id = auth.uid()
    )
  )
);

-- Drop the old restrictive policy and replace with the new one
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;