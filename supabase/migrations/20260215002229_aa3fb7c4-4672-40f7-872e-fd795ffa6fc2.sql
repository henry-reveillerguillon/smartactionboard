ALTER TABLE public.user_preferences ALTER COLUMN feature_history SET DEFAULT true;

UPDATE public.user_preferences SET feature_history = true WHERE feature_history = false;