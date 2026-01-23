-- 1) Ensure one store per member (unique membership per member)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'store_memberships_member_user_id_key'
  ) THEN
    ALTER TABLE public.store_memberships
      ADD CONSTRAINT store_memberships_member_user_id_key UNIQUE (member_user_id);
  END IF;
END
$$;

-- Helpful indexes for manager/team queries
CREATE INDEX IF NOT EXISTS idx_store_memberships_manager_store
  ON public.store_memberships(manager_user_id, store_id);

CREATE INDEX IF NOT EXISTS idx_store_memberships_store
  ON public.store_memberships(store_id);

-- 2) Keep user_directory synced from profiles (used by manager selector)
-- Backfill directory (idempotent)
INSERT INTO public.user_directory (user_id, display_name)
SELECT p.user_id, p.display_name
FROM public.profiles p
ON CONFLICT (user_id) DO UPDATE
SET display_name = EXCLUDED.display_name,
    updated_at = now();

-- Add trigger so future profile changes keep the directory up to date
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgname = 'trg_sync_user_directory_from_profile'
  ) THEN
    CREATE TRIGGER trg_sync_user_directory_from_profile
    AFTER INSERT OR UPDATE OF display_name
    ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.sync_user_directory_from_profile();
  END IF;
END
$$;