-- ============================================================================
-- SAMU MCQs — Medical Learning Library Schema
-- Optional Postgres tables (backend also persists seamlessly via system-state)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.library_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT DEFAULT '',
  icon TEXT DEFAULT 'video',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.library_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  resource_type TEXT NOT NULL DEFAULT 'video',
  provider TEXT DEFAULT 'Other',
  category_id TEXT DEFAULT '',
  faculty TEXT DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  subtitle_url TEXT DEFAULT '',
  thumbnail TEXT DEFAULT '',
  duration TEXT DEFAULT '',
  file_size TEXT DEFAULT '',
  year TEXT DEFAULT 'All Years',
  course_id TEXT DEFAULT '',
  subject_id TEXT DEFAULT '',
  subject_name TEXT DEFAULT '',
  topic_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  topic_names JSONB NOT NULL DEFAULT '[]'::jsonb,
  related_mcq_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  related_resource_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  related_clinical_case_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_premium BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.learning_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_id TEXT NOT NULL,
  last_position NUMERIC NOT NULL DEFAULT 0,
  watched_duration NUMERIC NOT NULL DEFAULT 0,
  total_duration NUMERIC NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  last_topic_id TEXT DEFAULT '',
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT learning_progress_user_resource UNIQUE (user_id, resource_id)
);

ALTER TABLE public.library_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published library categories" ON public.library_categories;
CREATE POLICY "Public read published library categories"
  ON public.library_categories FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public read published library resources" ON public.library_resources;
CREATE POLICY "Public read published library resources"
  ON public.library_resources FOR SELECT USING (is_published = TRUE);

DROP POLICY IF EXISTS "Users manage own learning progress" ON public.learning_progress;
CREATE POLICY "Users manage own learning progress"
  ON public.learning_progress FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
