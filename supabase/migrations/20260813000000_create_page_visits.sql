-- ──────────────────────────────────────────────────────────────────────────────
-- Migration: Create page_visits table for lightweight Visitor Analytics
-- ──────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.page_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  path TEXT NOT NULL,
  session_id TEXT NOT NULL,
  visited_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.page_visits ENABLE ROW LEVEL SECURITY;

-- Allow public fire-and-forget inserts for tracking
CREATE POLICY "Allow public inserts into page_visits"
  ON public.page_visits
  FOR INSERT
  WITH CHECK (true);

-- Allow authenticated read of page_visits for analytics
CREATE POLICY "Allow authenticated read of page_visits"
  ON public.page_visits
  FOR SELECT
  USING (true);

-- Performance Indexes for fast aggregate analytics
CREATE INDEX IF NOT EXISTS idx_page_visits_visited_at ON public.page_visits(visited_at DESC);
CREATE INDEX IF NOT EXISTS idx_page_visits_path ON public.page_visits(path);
CREATE INDEX IF NOT EXISTS idx_page_visits_session ON public.page_visits(session_id);
