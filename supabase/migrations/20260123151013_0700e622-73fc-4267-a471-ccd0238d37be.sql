-- SECURITY HARDENING: roles + push subscriptions

-- 1) user_roles: prevent self-escalation; default to 'equipe'

-- Ensure a single role row per user_id
CREATE UNIQUE INDEX IF NOT EXISTS user_roles_user_id_unique ON public.user_roles (user_id);

-- Function used by trigger to ensure a default role row exists
CREATE OR REPLACE FUNCTION public.ensure_user_role_row(_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_roles(user_id, role)
  VALUES (_user_id, 'equipe'::public.app_role)
  ON CONFLICT (user_id) DO NOTHING;
END;
$$;

-- Trigger function for profiles insert
CREATE OR REPLACE FUNCTION public.trg_profiles_ensure_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.ensure_user_role_row(NEW.user_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_ensure_role ON public.profiles;
CREATE TRIGGER profiles_ensure_role
AFTER INSERT ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.trg_profiles_ensure_role();

-- Backfill: create role rows for existing profiles that are missing one
INSERT INTO public.user_roles(user_id, role)
SELECT p.user_id, 'equipe'::public.app_role
FROM public.profiles p
LEFT JOIN public.user_roles ur ON ur.user_id = p.user_id
WHERE ur.user_id IS NULL;

-- Replace RLS policies on user_roles
DROP POLICY IF EXISTS "Users can view their own role" ON public.user_roles;
DROP POLICY IF EXISTS "Users can insert their own role" ON public.user_roles;
DROP POLICY IF EXISTS "Users can update their own role" ON public.user_roles;

CREATE POLICY "Users can view their own role"
ON public.user_roles
FOR SELECT
USING (auth.uid() = user_id);

-- Allow creating/updating ONLY to 'equipe' (no self-promotion to manager)
CREATE POLICY "Users can create their own role (equipe only)"
ON public.user_roles
FOR INSERT
WITH CHECK (auth.uid() = user_id AND role = 'equipe'::public.app_role);

CREATE POLICY "Users can downgrade their role (equipe only)"
ON public.user_roles
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id AND role = 'equipe'::public.app_role);


-- 2) push_subscriptions: make credentials non-queryable by clients
-- The web app doesn't need to SELECT from this table; subscriptions are managed via backend functions.

DROP POLICY IF EXISTS "Users can view their own push subscriptions" ON public.push_subscriptions;

-- (Optional) you may later also drop insert/update/delete policies once all writes go through service-role backend.
