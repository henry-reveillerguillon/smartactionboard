
-- Create is_siege() helper function
CREATE OR REPLACE FUNCTION public.is_siege(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = 'siege'::public.app_role
  );
$$;

-- RLS: Siege can view ALL profiles (read-only)
CREATE POLICY "Siege can view all profiles"
  ON public.profiles
  FOR SELECT
  USING (is_siege(auth.uid()));

-- RLS: Siege can view ALL actions (read-only)
CREATE POLICY "Siege can view all actions"
  ON public.actions
  FOR SELECT
  USING (is_siege(auth.uid()));

-- RLS: Siege can view ALL store_memberships (read-only)
CREATE POLICY "Siege can view all memberships"
  ON public.store_memberships
  FOR SELECT
  USING (is_siege(auth.uid()));

-- RLS: Siege can view ALL user_directory entries
CREATE POLICY "Siege can view all directory"
  ON public.user_directory
  FOR SELECT
  USING (is_siege(auth.uid()));
