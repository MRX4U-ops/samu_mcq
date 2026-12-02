-- ============================================================================
-- SAMU MCQs — AI Learning Assistant, Study Planner & Personal Learning Path
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.student_study_goals (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  daily_target_minutes INTEGER NOT NULL DEFAULT 120,
  weekly_target_hours NUMERIC NOT NULL DEFAULT 14,
  exam_name TEXT DEFAULT '',
  exam_date DATE,
  preferred_subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.study_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  task_type TEXT NOT NULL DEFAULT 'mcq',
  subject_name TEXT DEFAULT '',
  topic_id TEXT DEFAULT '',
  resource_id TEXT DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  scheduled_date DATE NOT NULL DEFAULT CURRENT_DATE,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'manual',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.study_reminders (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  daily_time TEXT NOT NULL DEFAULT '19:00',
  frequency TEXT NOT NULL DEFAULT 'daily',
  quiet_hours_start TEXT NOT NULL DEFAULT '23:00',
  quiet_hours_end TEXT NOT NULL DEFAULT '06:30',
  remind_revision BOOLEAN NOT NULL DEFAULT TRUE,
  remind_missed BOOLEAN NOT NULL DEFAULT TRUE,
  remind_exams BOOLEAN NOT NULL DEFAULT TRUE,
  timezone TEXT DEFAULT 'UTC',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.topic_performance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_name TEXT DEFAULT '',
  topic_id TEXT NOT NULL,
  topic_title TEXT DEFAULT '',
  attempts INTEGER NOT NULL DEFAULT 0,
  correct INTEGER NOT NULL DEFAULT 0,
  wrong INTEGER NOT NULL DEFAULT 0,
  repeated_mistakes INTEGER NOT NULL DEFAULT 0,
  total_time_sec INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'insufficient_data',
  last_attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT topic_performance_user_topic UNIQUE (user_id, topic_id)
);

CREATE TABLE IF NOT EXISTS public.learning_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL,
  topic_title TEXT DEFAULT '',
  subject_name TEXT DEFAULT '',
  reason TEXT NOT NULL,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  feature TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'English',
  provider TEXT NOT NULL DEFAULT 'cache',
  cached BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.student_study_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topic_performance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own study goals" ON public.student_study_goals;
CREATE POLICY "Users manage own study goals" ON public.student_study_goals
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own study tasks" ON public.study_tasks;
CREATE POLICY "Users manage own study tasks" ON public.study_tasks
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own study reminders" ON public.study_reminders;
CREATE POLICY "Users manage own study reminders" ON public.study_reminders
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own topic performance" ON public.topic_performance;
CREATE POLICY "Users manage own topic performance" ON public.topic_performance
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own recommendations" ON public.learning_recommendations;
CREATE POLICY "Users manage own recommendations" ON public.learning_recommendations
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users view own AI logs" ON public.ai_usage_logs;
CREATE POLICY "Users view own AI logs" ON public.ai_usage_logs
  FOR SELECT USING (auth.uid() = user_id);
