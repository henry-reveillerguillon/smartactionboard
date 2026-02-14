-- Set all advanced feature flags to default false for new users
ALTER TABLE public.user_preferences
  ALTER COLUMN feature_weather SET DEFAULT false,
  ALTER COLUMN feature_delegation SET DEFAULT false,
  ALTER COLUMN feature_brief SET DEFAULT false,
  ALTER COLUMN feature_business_impact SET DEFAULT false,
  ALTER COLUMN feature_time_estimate SET DEFAULT false,
  ALTER COLUMN feature_progression SET DEFAULT false,
  ALTER COLUMN feature_reject_comment SET DEFAULT false;