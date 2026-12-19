-- ============================================================================
-- Migration 002: Optional Double Trouble Over with Wicket Penalty
-- Safe, additive migration: existing matches remain untouched.
-- ============================================================================

ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS double_trouble_nominations JSONB NOT NULL DEFAULT '[]'::jsonb;
