-- Allow siege users to view all user roles
CREATE POLICY "Siege can view all roles"
  ON public.user_roles
  FOR SELECT
  USING (is_siege(auth.uid()));