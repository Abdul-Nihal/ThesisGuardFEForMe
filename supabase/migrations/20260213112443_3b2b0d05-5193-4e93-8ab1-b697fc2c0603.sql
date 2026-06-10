
-- Add additional columns to scans table for detailed results
ALTER TABLE public.scans
  ADD COLUMN word_count INTEGER,
  ADD COLUMN paragraph_count INTEGER,
  ADD COLUMN processing_time_ms INTEGER,
  ADD COLUMN full_text TEXT;
