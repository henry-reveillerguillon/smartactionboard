ALTER TABLE public.user_preferences 
ADD COLUMN IF NOT EXISTS feature_reject_comment boolean NOT NULL DEFAULT false;