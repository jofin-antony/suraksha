-- Suraksha AI (സുരക്ഷ AI) PostgreSQL / Supabase Reference Schema with RLS Policies
-- Note: In AI Studio runtime, Cloud SQL for PostgreSQL is managed via Drizzle ORM (src/db/schema.ts).
-- Use this SQL migration when deploying directly to Supabase PostgreSQL.

CREATE TABLE IF NOT EXISTS public.scam_reports (
  id BIGSERIAL PRIMARY KEY,
  masked_text TEXT NOT NULL,
  language_tag TEXT NOT NULL CHECK (language_tag IN ('Manglish', 'Malayalam', 'Code-Mixed', 'English')),
  verdict TEXT NOT NULL CHECK (verdict IN ('SCAM', 'SUSPICIOUS', 'SAFE')),
  risk_score INTEGER NOT NULL CHECK (risk_score >= 0 AND risk_score <= 100),
  category TEXT NOT NULL,
  red_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  malayalam_explanation TEXT NOT NULL,
  english_summary TEXT NOT NULL,
  pii_masked_count INTEGER NOT NULL DEFAULT 0,
  source_type TEXT NOT NULL DEFAULT 'text',
  user_uid TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.trending_scams (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title_en TEXT NOT NULL,
  title_ml TEXT NOT NULL,
  category TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('CRITICAL', 'HIGH', 'MODERATE')),
  summary_en TEXT NOT NULL,
  summary_ml TEXT NOT NULL,
  sample_message TEXT NOT NULL,
  safety_steps_ml JSONB NOT NULL DEFAULT '[]'::jsonb,
  safety_steps_en JSONB NOT NULL DEFAULT '[]'::jsonb,
  faq_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  report_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row-Level Security (RLS)
ALTER TABLE public.scam_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trending_scams ENABLE ROW LEVEL SECURITY;

-- Public read-only access to anonymized dataset reports (PII scrubbed before insert)
CREATE POLICY "Allow public read of anonymized scam reports"
  ON public.scam_reports
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Insert restricted to server-side service role (after PII scrubbing in /api/analyze)
CREATE POLICY "Allow service role inserts on scam_reports"
  ON public.scam_reports
  FOR INSERT
  TO service_role
  WITH CHECK (true);

-- Public read-only access to curated trending Kerala scam advisories
CREATE POLICY "Allow public read of trending scams"
  ON public.trending_scams
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow service role writes on trending_scams"
  ON public.trending_scams
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_scam_reports_category ON public.scam_reports (category);
CREATE INDEX IF NOT EXISTS idx_scam_reports_verdict ON public.scam_reports (verdict);
CREATE INDEX IF NOT EXISTS idx_scam_reports_created_at ON public.scam_reports (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_trending_scams_slug ON public.trending_scams (slug);
