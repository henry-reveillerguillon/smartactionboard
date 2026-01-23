-- Remove notifications + web push system
-- 1) Drop trigger (if exists) that enqueues pushes from notifications
DROP TRIGGER IF EXISTS trg_notifications_enqueue_push ON public.notifications;

-- 2) Drop helper function used by trigger
DROP FUNCTION IF EXISTS public.enqueue_push_for_urgent_stockout();

-- 3) Drop tables (order matters due to FK push_outbox -> notifications)
DROP TABLE IF EXISTS public.push_outbox;
DROP TABLE IF EXISTS public.push_subscriptions;
DROP TABLE IF EXISTS public.notifications;
