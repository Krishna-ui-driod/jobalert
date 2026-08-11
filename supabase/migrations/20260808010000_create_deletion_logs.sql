-- Table to store logs when a job post is automatically deleted (10 days post application deadline)
CREATE TABLE IF NOT EXISTS public.deletion_logs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  exam_title text NOT NULL,
  application_end text,
  auto_delete_at text,
  reason text NOT NULL,
  deleted_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.deletion_logs ENABLE ROW LEVEL SECURITY;

-- Allow public read access to deletion logs
CREATE POLICY "Allow public read access to deletion_logs"
  ON public.deletion_logs FOR SELECT USING (true);

-- Allow authenticated/service insert to deletion_logs
CREATE POLICY "Allow service insert to deletion_logs"
  ON public.deletion_logs FOR INSERT WITH CHECK (true);
