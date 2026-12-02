-- ============================================================
-- SSMU MCQs — Non-Destructive Supabase Security Hardening SQL
-- Run in Supabase SQL Editor. Preserves all existing data.
-- ============================================================

-- 1. Security Audit Logs table for monitoring & incident response
CREATE TABLE IF NOT EXISTS public.security_audit_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    event_type TEXT NOT NULL,
    severity TEXT DEFAULT 'INFO' CHECK (severity IN ('INFO', 'WARN', 'HIGH', 'CRITICAL')),
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ip_address TEXT,
    endpoint TEXT,
    details JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins view security audit logs" ON public.security_audit_logs;
CREATE POLICY "Admins view security audit logs" ON public.security_audit_logs
    FOR SELECT USING (public.is_admin());

-- 2. Tighten Battle Tables RLS (replace overly permissive FOR ALL policies)
-- Backend service_role bypasses RLS for room/question orchestration;
-- authenticated users can only read rooms/players/results, not mutate arbitrary records directly.
DROP POLICY IF EXISTS "Allow authenticated manage battle_rooms" ON public.battle_rooms;
DROP POLICY IF EXISTS "Allow authenticated manage battle_players" ON public.battle_players;
DROP POLICY IF EXISTS "Allow authenticated manage battle_questions" ON public.battle_questions;
DROP POLICY IF EXISTS "Allow authenticated manage battle_results" ON public.battle_results;

DROP POLICY IF EXISTS "Allow authenticated read battle_questions" ON public.battle_questions;
CREATE POLICY "Subscribed users read battle_questions" ON public.battle_questions
    FOR SELECT USING (public.check_active_subscription(auth.uid()) OR public.is_admin());
