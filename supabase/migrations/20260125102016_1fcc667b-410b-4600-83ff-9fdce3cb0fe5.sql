-- Create a security definer function to get the user's store_id safely
CREATE OR REPLACE FUNCTION public.get_user_store_id(_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT store_id FROM public.profiles WHERE user_id = _user_id
$$;

-- Drop the problematic policy that causes infinite recursion
DROP POLICY IF EXISTS "Managers can view same-store profiles" ON public.profiles;

-- Recreate policies properly for profiles
-- 1. Users can view their own profile
CREATE POLICY "Users can view own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- 2. Managers can view profiles of users in the same store (using function to avoid recursion)
CREATE POLICY "Managers can view same-store profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  is_manager(auth.uid())
  AND store_id IS NOT NULL
  AND store_id = public.get_user_store_id(auth.uid())
);