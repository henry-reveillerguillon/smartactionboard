-- Add feature flags for business impact, time estimation, and progression history
ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS feature_business_impact boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS feature_time_estimate boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS feature_progression boolean NOT NULL DEFAULT true;