-- ============================================================================
-- SAMU MCQs — Bookmarks (Saved Vault) Schema
-- Run in Supabase SQL Editor if you want Postgres table storage in addition to
-- automatic Supabase Storage persistence.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. User-specific Bookmark Folders
CREATE TABLE IF NOT EXISTS public.bookmark_folders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT bookmark_folders_name_len CHECK (char_length(name) BETWEEN 1 AND 50)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookmark_folders_user_name
  ON public.bookmark_folders (user_id, lower(name));

CREATE INDEX IF NOT EXISTS idx_bookmark_folders_user_id
  ON public.bookmark_folders (user_id);

-- 2. User-specific Bookmarks
CREATE TABLE IF NOT EXISTS public.bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL,
  content_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  topic TEXT DEFAULT '',
  folder_id UUID REFERENCES public.bookmark_folders(id) ON DELETE SET NULL,
  personal_note TEXT DEFAULT '',
  is_priority BOOLEAN NOT NULL DEFAULT FALSE,
  target_route TEXT DEFAULT '/home',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT bookmarks_unique_user_item UNIQUE (user_id, content_type, content_id)
);

CREATE INDEX IF NOT EXISTS idx_bookmarks_user_created
  ON public.bookmarks (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookmarks_user_type
  ON public.bookmarks (user_id, content_type);

CREATE INDEX IF NOT EXISTS idx_bookmarks_user_folder
  ON public.bookmarks (user_id, folder_id);

-- 3. Row-Level Security (Strict per-user isolation)
ALTER TABLE public.bookmark_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own bookmark folders" ON public.bookmark_folders;
CREATE POLICY "Users can view own bookmark folders"
  ON public.bookmark_folders FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own bookmark folders" ON public.bookmark_folders;
CREATE POLICY "Users can insert own bookmark folders"
  ON public.bookmark_folders FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own bookmark folders" ON public.bookmark_folders;
CREATE POLICY "Users can update own bookmark folders"
  ON public.bookmark_folders FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own bookmark folders" ON public.bookmark_folders;
CREATE POLICY "Users can delete own bookmark folders"
  ON public.bookmark_folders FOR DELETE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own bookmarks" ON public.bookmarks;
CREATE POLICY "Users can view own bookmarks"
  ON public.bookmarks FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own bookmarks" ON public.bookmarks;
CREATE POLICY "Users can insert own bookmarks"
  ON public.bookmarks FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own bookmarks" ON public.bookmarks;
CREATE POLICY "Users can update own bookmarks"
  ON public.bookmarks FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own bookmarks" ON public.bookmarks;
CREATE POLICY "Users can delete own bookmarks"
  ON public.bookmarks FOR DELETE
  USING (auth.uid() = user_id);
