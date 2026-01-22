-- Extend actions for daily sets
ALTER TABLE public.actions
  ADD COLUMN IF NOT EXISTS day date NOT NULL DEFAULT CURRENT_DATE;

ALTER TABLE public.actions
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'seed';

CREATE INDEX IF NOT EXISTS idx_actions_user_day ON public.actions(user_id, day);

-- Web Push subscriptions
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, endpoint)
);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own push subscriptions" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Users can create their own push subscriptions" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Users can update their own push subscriptions" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Users can delete their own push subscriptions" ON public.push_subscriptions;

CREATE POLICY "Users can view their own push subscriptions"
ON public.push_subscriptions
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own push subscriptions"
ON public.push_subscriptions
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own push subscriptions"
ON public.push_subscriptions
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own push subscriptions"
ON public.push_subscriptions
FOR DELETE
USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS update_push_subscriptions_updated_at ON public.push_subscriptions;
CREATE TRIGGER update_push_subscriptions_updated_at
BEFORE UPDATE ON public.push_subscriptions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Push outbox for batching
CREATE TABLE IF NOT EXISTS public.push_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  notification_id uuid NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  deliver_after timestamptz NOT NULL DEFAULT (now() + interval '5 minutes'),
  delivered_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (notification_id)
);

ALTER TABLE public.push_outbox ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own push outbox" ON public.push_outbox;
DROP POLICY IF EXISTS "Users can create their own push outbox" ON public.push_outbox;
DROP POLICY IF EXISTS "Users can update their own push outbox" ON public.push_outbox;
DROP POLICY IF EXISTS "Users can delete their own push outbox" ON public.push_outbox;

CREATE POLICY "Users can view their own push outbox"
ON public.push_outbox
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own push outbox"
ON public.push_outbox
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own push outbox"
ON public.push_outbox
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own push outbox"
ON public.push_outbox
FOR DELETE
USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS update_push_outbox_updated_at ON public.push_outbox;
CREATE TRIGGER update_push_outbox_updated_at
BEFORE UPDATE ON public.push_outbox
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_push_outbox_due ON public.push_outbox(deliver_after)
WHERE delivered_at IS NULL;

-- Trigger: enqueue push for urgent stockouts
CREATE OR REPLACE FUNCTION public.enqueue_push_for_urgent_stockout()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF (NEW.type = 'stockout' AND NEW.priority = 'urgent') THEN
    INSERT INTO public.push_outbox(user_id, notification_id, deliver_after)
    VALUES (NEW.user_id, NEW.id, now() + interval '5 minutes')
    ON CONFLICT (notification_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notifications_enqueue_push ON public.notifications;
CREATE TRIGGER trg_notifications_enqueue_push
AFTER INSERT ON public.notifications
FOR EACH ROW
EXECUTE FUNCTION public.enqueue_push_for_urgent_stockout();
