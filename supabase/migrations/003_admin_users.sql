-- ============================================================================
-- Migration 003: Dynamic Admin Allowlist (admin_users)
-- Allows existing admins to add/remove other admin Gmail accounts from Settings.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.admin_users (
  email TEXT PRIMARY KEY,
  added_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
-- No public SELECT/INSERT/DELETE policies: accessed only by server service_role.
