-- 1) Extend profiles for onboarding data
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS first_name text,
ADD COLUMN IF NOT EXISTS last_name text,
ADD COLUMN IF NOT EXISTS store_id text,
ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz;

-- Optional FK to stores (text PK) to keep integrity
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_store_id_fkey'
  ) THEN
    ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_store_id_fkey
    FOREIGN KEY (store_id) REFERENCES public.stores(id)
    ON UPDATE CASCADE
    ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_profiles_store_id ON public.profiles(store_id);

-- 2) Role requests (users can request, but not self-promote)
CREATE TABLE IF NOT EXISTS public.role_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  requested_role public.app_role NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.role_requests ENABLE ROW LEVEL SECURITY;

-- Keep updated_at fresh
DROP TRIGGER IF EXISTS update_role_requests_updated_at ON public.role_requests;
CREATE TRIGGER update_role_requests_updated_at
BEFORE UPDATE ON public.role_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Users: create + view their own request
DROP POLICY IF EXISTS "Users can view their own role request" ON public.role_requests;
CREATE POLICY "Users can view their own role request"
ON public.role_requests
FOR SELECT
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create their own role request" ON public.role_requests;
CREATE POLICY "Users can create their own role request"
ON public.role_requests
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update their own request while pending
DROP POLICY IF EXISTS "Users can update their own pending role request" ON public.role_requests;
CREATE POLICY "Users can update their own pending role request"
ON public.role_requests
FOR UPDATE
USING (auth.uid() = user_id AND status = 'pending')
WITH CHECK (auth.uid() = user_id AND status = 'pending');

-- Managers can review all requests (no write here; approval should be done via secure backend function later)
DROP POLICY IF EXISTS "Managers can view role requests" ON public.role_requests;
CREATE POLICY "Managers can view role requests"
ON public.role_requests
FOR SELECT
USING (public.is_manager(auth.uid()));
