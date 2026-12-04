-- ============================================================
-- DailyDopamine.pro - Neon schema for task sync (Data API + Auth)
-- Run in Neon SQL Editor after enabling Data API + Managed Auth
-- ============================================================

-- 1. One row per authenticated user; task payloads stored as JSONB
CREATE TABLE IF NOT EXISTS public.task_state (
  user_id text PRIMARY KEY DEFAULT (auth.user_id()),
  tasks jsonb NOT NULL DEFAULT '[]'::jsonb,
  completed_tasks jsonb NOT NULL DEFAULT '[]'::jsonb,
  canceled_tasks jsonb NOT NULL DEFAULT '[]'::jsonb,
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Row Level Security
ALTER TABLE public.task_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own task state" ON public.task_state;

CREATE POLICY "Users can manage own task state"
  ON public.task_state
  FOR ALL
  TO authenticated
  USING ((SELECT auth.user_id()) = user_id)
  WITH CHECK ((SELECT auth.user_id()) = user_id);

-- 3. Grants for Data API roles (also applied when enabling "Grant public schema access")
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_state TO authenticated;

-- ============================================================
-- Done. Refresh Data API schema cache after running this script.
-- ============================================================
