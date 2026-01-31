-- Update check constraint on actions.status to allow new statuses
ALTER TABLE public.actions DROP CONSTRAINT IF EXISTS actions_status_check;

ALTER TABLE public.actions ADD CONSTRAINT actions_status_check 
  CHECK (status IN ('pending', 'in_progress', 'done', 'delegated', 'rejected'));