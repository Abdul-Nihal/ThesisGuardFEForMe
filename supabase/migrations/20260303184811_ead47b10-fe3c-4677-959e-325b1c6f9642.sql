ALTER TABLE public.scans 
  ADD COLUMN IF NOT EXISTS thesis_type text DEFAULT 'monograph',
  ADD COLUMN IF NOT EXISTS language_mode text DEFAULT 'english_only',
  ADD COLUMN IF NOT EXISTS citation_style text DEFAULT 'APA';