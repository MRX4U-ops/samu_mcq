-- SSMU MCQs Code-Based Multiplayer Quiz Battle Migration (Supabase / Postgres)
-- Safe to run multiple times (idempotent).

CREATE TABLE IF NOT EXISTS public.battle_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  battle_name text,
  host_user_id uuid NOT NULL,
  course_id text,
  course_title text,
  subject_id text,
  subject_title text,
  topic_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  topics_summary text,
  question_type text NOT NULL DEFAULT 'test_question',
  question_count integer NOT NULL DEFAULT 10,
  max_players integer NOT NULL DEFAULT 10,
  time_per_question integer NOT NULL DEFAULT 20,
  status text NOT NULL DEFAULT 'WAITING',
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  ended_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.battle_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid REFERENCES public.battle_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  name text NOT NULL,
  avatar_url text,
  is_host boolean NOT NULL DEFAULT false,
  is_ready boolean NOT NULL DEFAULT false,
  score integer NOT NULL DEFAULT 0,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.battle_question_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid REFERENCES public.battle_rooms(id) ON DELETE CASCADE,
  question_index integer NOT NULL,
  mcq_id text,
  question text NOT NULL,
  image_url text,
  options jsonb NOT NULL,
  correct_index integer NOT NULL,
  explanation text DEFAULT '',
  UNIQUE (room_id, question_index)
);

CREATE TABLE IF NOT EXISTS public.battle_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid REFERENCES public.battle_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  question_index integer NOT NULL,
  selected_index integer NOT NULL,
  is_correct boolean NOT NULL DEFAULT false,
  points_awarded integer NOT NULL DEFAULT 0,
  time_taken_ms integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, user_id, question_index)
);

CREATE TABLE IF NOT EXISTS public.battle_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid REFERENCES public.battle_rooms(id) ON DELETE CASCADE,
  room_code text NOT NULL,
  user_id uuid NOT NULL,
  name text NOT NULL,
  rank integer NOT NULL,
  score integer NOT NULL DEFAULT 0,
  correct_answers integer NOT NULL DEFAULT 0,
  wrong_answers integer NOT NULL DEFAULT 0,
  unanswered integer NOT NULL DEFAULT 0,
  accuracy numeric(5,2) NOT NULL DEFAULT 0,
  total_time_ms integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.battle_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_code text UNIQUE NOT NULL,
  room_code text NOT NULL,
  battle_name text,
  user_id uuid NOT NULL,
  winner_name text NOT NULL,
  course_title text,
  subject_title text,
  topics_summary text,
  score integer NOT NULL DEFAULT 0,
  correct_answers integer NOT NULL DEFAULT 0,
  total_questions integer NOT NULL DEFAULT 0,
  accuracy numeric(5,2) NOT NULL DEFAULT 0,
  issued_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_battle_rooms_code ON public.battle_rooms (code);
CREATE INDEX IF NOT EXISTS idx_battle_results_user ON public.battle_results (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_battle_certs_user ON public.battle_certificates (user_id, issued_at DESC);
