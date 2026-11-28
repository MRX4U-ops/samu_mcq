-- SSMU MCQs Case of the Day – Clinical Reasoning Module Migration (Supabase / Postgres)
-- Safe to run multiple times (idempotent).

CREATE TABLE IF NOT EXISTS public.clinical_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  specialty text NOT NULL,
  course_id text,
  difficulty text NOT NULL DEFAULT 'Moderate',
  estimated_minutes integer NOT NULL DEFAULT 10,
  clinical_scenario text NOT NULL,
  patient_info jsonb NOT NULL DEFAULT '{}'::jsonb,
  references_notes text DEFAULT '',
  status text NOT NULL DEFAULT 'draft',
  publish_date date,
  scheduled_at timestamptz,
  published_at timestamptz,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.clinical_case_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid REFERENCES public.clinical_cases(id) ON DELETE CASCADE,
  stage_number integer NOT NULL,
  title text NOT NULL,
  narrative text DEFAULT '',
  vitals jsonb DEFAULT '{}'::jsonb,
  labs jsonb DEFAULT '[]'::jsonb,
  images jsonb DEFAULT '[]'::jsonb,
  UNIQUE (case_id, stage_number)
);

CREATE TABLE IF NOT EXISTS public.clinical_case_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid REFERENCES public.clinical_cases(id) ON DELETE CASCADE,
  stage_number integer NOT NULL,
  question_order integer NOT NULL,
  question_type text NOT NULL DEFAULT 'SBA',
  skill_category text NOT NULL DEFAULT 'Diagnosis',
  question text NOT NULL,
  options jsonb NOT NULL,
  correct_index integer NOT NULL DEFAULT 0,
  clinical_reasoning text DEFAULT '',
  wrong_options_analysis text DEFAULT '',
  clinical_clues text DEFAULT '',
  exam_pearls text DEFAULT '',
  learning_point text DEFAULT '',
  marks integer NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS public.clinical_case_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid REFERENCES public.clinical_cases(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  publish_date date,
  status text NOT NULL DEFAULT 'in_progress',
  score integer NOT NULL DEFAULT 0,
  correct_answers integer NOT NULL DEFAULT 0,
  total_questions integer NOT NULL DEFAULT 0,
  accuracy numeric(5,2) NOT NULL DEFAULT 0,
  time_taken_sec integer NOT NULL DEFAULT 0,
  skill_breakdown jsonb DEFAULT '{}'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  UNIQUE (case_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.clinical_case_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid REFERENCES public.clinical_case_attempts(id) ON DELETE CASCADE,
  question_id text NOT NULL,
  selected_index integer NOT NULL,
  is_correct boolean NOT NULL DEFAULT false,
  answered_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (attempt_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.clinical_case_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  badge_key text NOT NULL,
  badge_title text NOT NULL,
  badge_description text DEFAULT '',
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, badge_key)
);

CREATE INDEX IF NOT EXISTS idx_clinical_cases_status_date ON public.clinical_cases (status, publish_date DESC);
CREATE INDEX IF NOT EXISTS idx_clinical_attempts_user ON public.clinical_case_attempts (user_id, completed_at DESC);
