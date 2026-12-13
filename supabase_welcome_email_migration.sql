-- Add idempotent welcome email tracking columns to public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS welcome_email_sent BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS welcome_email_sent_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_profiles_welcome_email_sent
  ON public.profiles (id)
  WHERE welcome_email_sent = FALSE;
