-- ============================================================================
-- SAMU MCQs — AI Medical Resume & CV Builder Migration
-- Safe, idempotent migration preserving all existing tables and student rows.
-- ============================================================================

-- 1. RESUMES TABLE
CREATE TABLE IF NOT EXISTS public.resumes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT 'Medical CV',
    template_id TEXT NOT NULL DEFAULT 'modern-teal' CHECK (template_id IN ('classic', 'modern-teal', 'usmle-compact', 'royal-academic', 'minimal-slate', 'emerald-nhs', 'executive-navy')),
    resume_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    version INTEGER NOT NULL DEFAULT 1,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resumes_user_id ON public.resumes(user_id);
CREATE INDEX IF NOT EXISTS idx_resumes_user_updated ON public.resumes(user_id, updated_at DESC);

-- 2. RESUME SHARES TABLE (read-only public sharing with hashed tokens)
CREATE TABLE IF NOT EXISTS public.resume_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resume_id UUID NOT NULL REFERENCES public.resumes(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    share_token TEXT NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE,
    revoked_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resume_shares_resume_id ON public.resume_shares(resume_id);
CREATE INDEX IF NOT EXISTS idx_resume_shares_token_hash ON public.resume_shares(token_hash);

-- 3. ROW LEVEL SECURITY (Private by default; owner-only CRUD)
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resume_shares ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'resumes' AND policyname = 'Users manage own resumes'
    ) THEN
        CREATE POLICY "Users manage own resumes"
            ON public.resumes
            FOR ALL
            USING (auth.uid() = user_id)
            WITH CHECK (auth.uid() = user_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'resume_shares' AND policyname = 'Users manage own resume shares'
    ) THEN
        CREATE POLICY "Users manage own resume shares"
            ON public.resume_shares
            FOR ALL
            USING (auth.uid() = user_id)
            WITH CHECK (auth.uid() = user_id);
    END IF;
END $$;
