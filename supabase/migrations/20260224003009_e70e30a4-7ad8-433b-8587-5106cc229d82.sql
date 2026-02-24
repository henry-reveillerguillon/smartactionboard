
-- 1. Prevent any direct INSERT/UPDATE/DELETE on user_roles (managed via edge functions only)
CREATE POLICY "No direct insert on user_roles"
ON public.user_roles FOR INSERT
TO authenticated
WITH CHECK (false);

CREATE POLICY "No direct update on user_roles"
ON public.user_roles FOR UPDATE
TO authenticated
USING (false)
WITH CHECK (false);

CREATE POLICY "No direct delete on user_roles"
ON public.user_roles FOR DELETE
TO authenticated
USING (false);

-- 2. Prevent modification of feedback after submission
CREATE POLICY "No update on app_feedback"
ON public.app_feedback FOR UPDATE
TO authenticated
USING (false)
WITH CHECK (false);

CREATE POLICY "No delete on app_feedback"
ON public.app_feedback FOR DELETE
TO authenticated
USING (false);

-- 3. Allow users to delete their own notifications
CREATE POLICY "Users can delete their own notifications"
ON public.notifications FOR DELETE
TO authenticated
USING (auth.uid() = user_id);
