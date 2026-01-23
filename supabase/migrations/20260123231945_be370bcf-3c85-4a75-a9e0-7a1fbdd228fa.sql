-- Lock down permission roles: users must not be able to change their own role after creation.
-- Role changes must be performed only by privileged backend functions.

DO $$
BEGIN
  -- Drop the self-downgrade policy if it exists
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'user_roles'
      AND policyname = 'Users can downgrade their role (equipe only)'
  ) THEN
    EXECUTE 'DROP POLICY "Users can downgrade their role (equipe only)" ON public.user_roles';
  END IF;

  -- Drop the self-insert policy if it exists (row creation should be server-driven)
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'user_roles'
      AND policyname = 'Users can create their own role (equipe only)'
  ) THEN
    EXECUTE 'DROP POLICY "Users can create their own role (equipe only)" ON public.user_roles';
  END IF;
END $$;
