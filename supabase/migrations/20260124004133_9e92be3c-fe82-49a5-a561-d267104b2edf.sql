-- Add per-store brief configuration
ALTER TABLE public.stores
ADD COLUMN IF NOT EXISTS brief_time TEXT NOT NULL DEFAULT '08:30';

-- Keep updated_at current on updates (uses existing function)
DROP TRIGGER IF EXISTS update_stores_updated_at ON public.stores;
CREATE TRIGGER update_stores_updated_at
BEFORE UPDATE ON public.stores
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
