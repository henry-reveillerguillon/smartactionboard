-- Team membership + lightweight user directory

-- Public directory (non-sensitive) for selecting existing users
CREATE TABLE IF NOT EXISTS public.user_directory (
  user_id UUID NOT NULL PRIMARY KEY,
  display_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.user_directory ENABLE ROW LEVEL SECURITY;

-- Policies: each user can see themselves; any authenticated user can see directory (POC)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_directory' AND policyname='Users can view directory'
  ) THEN
    CREATE POLICY "Users can view directory"
    ON public.user_directory
    FOR SELECT
    TO authenticated
    USING (true);
  END IF;
END $$;

-- No direct writes from clients (directory is synced from profiles)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_directory' AND policyname='No direct inserts into directory'
  ) THEN
    CREATE POLICY "No direct inserts into directory"
    ON public.user_directory
    FOR INSERT
    TO authenticated
    WITH CHECK (false);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_directory' AND policyname='No direct updates into directory'
  ) THEN
    CREATE POLICY "No direct updates into directory"
    ON public.user_directory
    FOR UPDATE
    TO authenticated
    USING (false);
  END IF;
END $$;

-- Sync function: profiles -> user_directory
CREATE OR REPLACE FUNCTION public.sync_user_directory_from_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_directory(user_id, display_name)
  VALUES (NEW.user_id, NEW.display_name)
  ON CONFLICT (user_id) DO UPDATE
    SET display_name = EXCLUDED.display_name,
        updated_at = now();
  RETURN NEW;
END;
$$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'sync_user_directory_from_profile') THEN
    CREATE TRIGGER sync_user_directory_from_profile
    AFTER INSERT OR UPDATE OF display_name
    ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.sync_user_directory_from_profile();
  END IF;
END $$;

-- Team memberships: manager assigns members to a fixed store
CREATE TABLE IF NOT EXISTS public.store_memberships (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  manager_user_id UUID NOT NULL,
  member_user_id UUID NOT NULL UNIQUE,
  store_id TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_store_memberships_manager ON public.store_memberships(manager_user_id);
CREATE INDEX IF NOT EXISTS idx_store_memberships_store ON public.store_memberships(store_id);

ALTER TABLE public.store_memberships ENABLE ROW LEVEL SECURITY;

-- Member can read their own membership (store is fixed)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='store_memberships' AND policyname='Members can view their membership'
  ) THEN
    CREATE POLICY "Members can view their membership"
    ON public.store_memberships
    FOR SELECT
    TO authenticated
    USING (auth.uid() = member_user_id);
  END IF;
END $$;

-- Manager can read their team
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='store_memberships' AND policyname='Managers can view their team'
  ) THEN
    CREATE POLICY "Managers can view their team"
    ON public.store_memberships
    FOR SELECT
    TO authenticated
    USING (auth.uid() = manager_user_id);
  END IF;
END $$;

-- Manager assigns members (members cannot change manager)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='store_memberships' AND policyname='Managers can assign team'
  ) THEN
    CREATE POLICY "Managers can assign team"
    ON public.store_memberships
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = manager_user_id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='store_memberships' AND policyname='Managers can update team'
  ) THEN
    CREATE POLICY "Managers can update team"
    ON public.store_memberships
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = manager_user_id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='store_memberships' AND policyname='Managers can remove team'
  ) THEN
    CREATE POLICY "Managers can remove team"
    ON public.store_memberships
    FOR DELETE
    TO authenticated
    USING (auth.uid() = manager_user_id);
  END IF;
END $$;

-- Timestamp trigger
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_store_memberships_updated_at') THEN
    CREATE TRIGGER update_store_memberships_updated_at
    BEFORE UPDATE ON public.store_memberships
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

-- Allow managers to view actions of their team (read-only)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='actions' AND policyname='Managers can view team actions'
  ) THEN
    CREATE POLICY "Managers can view team actions"
    ON public.actions
    FOR SELECT
    TO authenticated
    USING (
      EXISTS (
        SELECT 1
        FROM public.store_memberships m
        WHERE m.member_user_id = actions.user_id
          AND m.manager_user_id = auth.uid()
      )
    );
  END IF;
END $$;
