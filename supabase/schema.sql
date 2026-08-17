-- =========================================================
-- Supabase Schema for Resume Lens (ATS Resume Screener)
-- =========================================================

-- 1. Create storage bucket for resumes
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'resumes',
  'resumes',
  true,
  10485760, -- 10MB limit
  ARRAY['application/pdf', 'text/plain']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['application/pdf', 'text/plain'];

-- Storage bucket policies (resumes)
CREATE POLICY "Public Access for Resumes"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'resumes');

CREATE POLICY "Allow Uploads to Resumes"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'resumes');

CREATE POLICY "Allow Updates to Resumes"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'resumes');

CREATE POLICY "Allow Deletes from Resumes"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'resumes');

-- =========================================================
-- 2. Single Resume Analysis Reports Table
-- =========================================================
CREATE TABLE IF NOT EXISTS public.analysis_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0,
  storage_path TEXT,
  job_title TEXT,
  job_description TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  semantic_score INTEGER NOT NULL DEFAULT 0,
  keyword_score INTEGER NOT NULL DEFAULT 0,
  resume_word_count INTEGER NOT NULL DEFAULT 0,
  jd_word_count INTEGER NOT NULL DEFAULT 0,
  found_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  missing_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommendations JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexes for analysis_reports
CREATE INDEX IF NOT EXISTS idx_analysis_reports_user_id ON public.analysis_reports(user_id);
CREATE INDEX IF NOT EXISTS idx_analysis_reports_created_at ON public.analysis_reports(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analysis_reports_score ON public.analysis_reports(score DESC);

-- RLS for analysis_reports
ALTER TABLE public.analysis_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all to view analysis reports"
  ON public.analysis_reports FOR SELECT
  USING (true);

CREATE POLICY "Allow all to insert analysis reports"
  ON public.analysis_reports FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow all to update own analysis reports"
  ON public.analysis_reports FOR UPDATE
  USING (auth.uid() = user_id OR user_id IS NULL);

CREATE POLICY "Allow all to delete own analysis reports"
  ON public.analysis_reports FOR DELETE
  USING (auth.uid() = user_id OR user_id IS NULL);

-- =========================================================
-- 3. Bulk Screening Sessions Table
-- =========================================================
CREATE TABLE IF NOT EXISTS public.screening_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'Bulk Resume Screening',
  job_description TEXT NOT NULL,
  candidate_count INTEGER NOT NULL DEFAULT 0,
  top_score INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexes for screening_sessions
CREATE INDEX IF NOT EXISTS idx_screening_sessions_user_id ON public.screening_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_screening_sessions_created_at ON public.screening_sessions(created_at DESC);

-- RLS for screening_sessions
ALTER TABLE public.screening_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all to view screening sessions"
  ON public.screening_sessions FOR SELECT
  USING (true);

CREATE POLICY "Allow all to insert screening sessions"
  ON public.screening_sessions FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow all to update own screening sessions"
  ON public.screening_sessions FOR UPDATE
  USING (auth.uid() = user_id OR user_id IS NULL);

CREATE POLICY "Allow all to delete own screening sessions"
  ON public.screening_sessions FOR DELETE
  USING (auth.uid() = user_id OR user_id IS NULL);

-- =========================================================
-- 4. Bulk Screening Candidates Table
-- =========================================================
CREATE TABLE IF NOT EXISTS public.screening_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.screening_sessions(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0,
  storage_path TEXT,
  score INTEGER NOT NULL DEFAULT 0,
  keyword_score INTEGER NOT NULL DEFAULT 0,
  semantic_score INTEGER NOT NULL DEFAULT 0,
  found_count INTEGER NOT NULL DEFAULT 0,
  missing_count INTEGER NOT NULL DEFAULT 0,
  word_count INTEGER NOT NULL DEFAULT 0,
  found_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  missing_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommendations JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'done',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexes for screening_candidates
CREATE INDEX IF NOT EXISTS idx_screening_candidates_session_id ON public.screening_candidates(session_id);
CREATE INDEX IF NOT EXISTS idx_screening_candidates_score ON public.screening_candidates(score DESC);

-- RLS for screening_candidates
ALTER TABLE public.screening_candidates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all to view screening candidates"
  ON public.screening_candidates FOR SELECT
  USING (true);

CREATE POLICY "Allow all to insert screening candidates"
  ON public.screening_candidates FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow all to update screening candidates"
  ON public.screening_candidates FOR UPDATE
  USING (true);

CREATE POLICY "Allow all to delete screening candidates"
  ON public.screening_candidates FOR DELETE
  USING (true);
