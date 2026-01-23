-- Stores: backend-driven store list + city assignment

CREATE TABLE IF NOT EXISTS public.stores (
  id text PRIMARY KEY,
  label text NOT NULL,
  city_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;

-- Helper: check if a user is a manager (security definer to avoid RLS recursion issues)
CREATE OR REPLACE FUNCTION public.is_manager(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = 'manager'::public.app_role
  );
$$;

-- Policies
DROP POLICY IF EXISTS "Authenticated can view stores" ON public.stores;
DROP POLICY IF EXISTS "Managers can manage stores" ON public.stores;

CREATE POLICY "Authenticated can view stores"
ON public.stores
FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Managers can manage stores"
ON public.stores
FOR ALL
USING (public.is_manager(auth.uid()))
WITH CHECK (public.is_manager(auth.uid()));

-- Keep updated_at in sync
DROP TRIGGER IF EXISTS update_stores_updated_at ON public.stores;
CREATE TRIGGER update_stores_updated_at
BEFORE UPDATE ON public.stores
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Seed default stores (id must match existing store_presets / memberships)
INSERT INTO public.stores (id, label, city_id)
VALUES
  ('paris_opera', 'Paris-Opéra', 'paris'),
  ('bordeaux_centre', 'Bordeaux-Centre', 'bordeaux'),
  ('toulouse_capitole', 'Toulouse-Capitole', 'toulouse')
ON CONFLICT (id) DO UPDATE
SET label = EXCLUDED.label,
    city_id = EXCLUDED.city_id,
    updated_at = now();
