-- In-app notifications for delegation

-- 1) Notifications table (in-app only)
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  type text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  action_id uuid NULL,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Users can read their own notifications
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
CREATE POLICY "Users can view their own notifications"
ON public.notifications
FOR SELECT
USING (auth.uid() = user_id);

-- Users can mark their own notifications as read
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
CREATE POLICY "Users can update their own notifications"
ON public.notifications
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- No direct inserts from clients (must go through backend function)
DROP POLICY IF EXISTS "No direct inserts notifications" ON public.notifications;
CREATE POLICY "No direct inserts notifications"
ON public.notifications
FOR INSERT
WITH CHECK (false);

-- 2) Add a user preference toggle (opt-in)
ALTER TABLE public.user_preferences
ADD COLUMN IF NOT EXISTS in_app_notifications_enabled boolean NOT NULL DEFAULT false;

-- 3) Enable realtime on notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- 4) Helpful indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_created
ON public.notifications (user_id, created_at DESC);