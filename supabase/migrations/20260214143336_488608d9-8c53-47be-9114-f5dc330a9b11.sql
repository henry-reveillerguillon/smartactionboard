-- Set all feature flag DB defaults to false for new profiles
ALTER TABLE public.user_preferences
  ALTER COLUMN feature_weather SET DEFAULT false,
  ALTER COLUMN feature_delegation SET DEFAULT false,
  ALTER COLUMN feature_brief SET DEFAULT false,
  ALTER COLUMN feature_business_impact SET DEFAULT false,
  ALTER COLUMN feature_time_estimate SET DEFAULT false,
  ALTER COLUMN feature_progression SET DEFAULT false,
  ALTER COLUMN feature_history SET DEFAULT false,
  ALTER COLUMN in_app_notifications_enabled SET DEFAULT false;