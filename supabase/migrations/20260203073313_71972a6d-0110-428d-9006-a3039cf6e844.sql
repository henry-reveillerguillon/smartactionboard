-- Add granular notification preferences columns
ALTER TABLE public.user_preferences
ADD COLUMN IF NOT EXISTS notify_performance_alerts boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS notify_daily_priorities boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS notify_action_completed boolean NOT NULL DEFAULT true;

-- Add comment for documentation
COMMENT ON COLUMN public.user_preferences.notify_performance_alerts IS 'Enable real-time performance alerts';
COMMENT ON COLUMN public.user_preferences.notify_daily_priorities IS 'Enable daily priority reminders on first login';
COMMENT ON COLUMN public.user_preferences.notify_action_completed IS 'Enable notifications when delegated actions are completed';