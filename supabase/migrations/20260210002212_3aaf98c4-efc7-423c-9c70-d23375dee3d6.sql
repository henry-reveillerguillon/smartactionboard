-- Add feature flag columns to user_preferences (all default to true)
ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS feature_weather boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS feature_delegation boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS feature_brief boolean NOT NULL DEFAULT true;