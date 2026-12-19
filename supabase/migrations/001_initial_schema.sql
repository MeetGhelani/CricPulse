-- ============================================================================
-- CRICKET MATCH SCORING & MANAGEMENT PLATFORM
-- Initial PostgreSQL / Supabase Schema (20 Tables)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. match_presets
CREATE TABLE IF NOT EXISTS public.match_presets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'custom',
  description TEXT,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  config JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. venues
CREATE TABLE IF NOT EXISTS public.venues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  city TEXT,
  country TEXT,
  surface_type TEXT DEFAULT 'turf',
  dimensions JSONB,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. tournaments
CREATE TABLE IF NOT EXISTS public.tournaments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  logo_url TEXT,
  format TEXT NOT NULL DEFAULT 'league',
  start_date DATE,
  end_date DATE,
  venue_id UUID REFERENCES public.venues(id) ON DELETE SET NULL,
  rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'upcoming',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. teams
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  short_name TEXT,
  logo_url TEXT,
  primary_color TEXT DEFAULT '#C4900A',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. players
CREATE TABLE IF NOT EXISTS public.players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  photo_url TEXT,
  jersey_number INTEGER,
  batting_style TEXT DEFAULT 'Right-hand bat',
  bowling_style TEXT DEFAULT 'Right-arm medium',
  playing_role TEXT DEFAULT 'All-rounder',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. team_players
CREATE TABLE IF NOT EXISTS public.team_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  is_captain BOOLEAN NOT NULL DEFAULT FALSE,
  is_wicketkeeper BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (team_id, player_id)
);

-- 7. matches
CREATE TABLE IF NOT EXISTS public.matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  format_label TEXT,
  category TEXT NOT NULL DEFAULT 'friendly',
  description TEXT,
  ball_type TEXT NOT NULL DEFAULT 'leather',
  venue_id UUID REFERENCES public.venues(id) ON DELETE SET NULL,
  venue_name TEXT,
  tournament_id UUID REFERENCES public.tournaments(id) ON DELETE SET NULL,
  scheduled_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'scheduled', -- scheduled | live | innings_break | completed | abandoned
  toss_winner_team_id UUID,
  toss_decision TEXT, -- bat | bowl
  current_innings INTEGER NOT NULL DEFAULT 1,
  result_summary TEXT,
  winner_team_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_matches_public_id ON public.matches(public_id);
CREATE INDEX IF NOT EXISTS idx_matches_status ON public.matches(status);

-- 8. match_access (NEVER exposed to public anon client)
CREATE TABLE IF NOT EXISTS public.match_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL UNIQUE REFERENCES public.matches(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  rotated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. match_configurations (immutable snapshot per match unless explicitly edited by authorized scorer)
CREATE TABLE IF NOT EXISTS public.match_configurations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL UNIQUE REFERENCES public.matches(id) ON DELETE CASCADE,
  preset_id UUID REFERENCES public.match_presets(id) ON DELETE SET NULL,
  config JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. match_teams
CREATE TABLE IF NOT EXISTS public.match_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  side TEXT NOT NULL CHECK (side IN ('A', 'B')),
  name TEXT NOT NULL,
  short_name TEXT,
  logo_url TEXT,
  batting_order INTEGER,
  UNIQUE (match_id, side)
);

-- 11. match_players
CREATE TABLE IF NOT EXISTS public.match_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  match_team_id UUID NOT NULL REFERENCES public.match_teams(id) ON DELETE CASCADE,
  player_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  jersey_number INTEGER,
  batting_style TEXT,
  bowling_style TEXT,
  playing_role TEXT,
  is_playing_xi BOOLEAN NOT NULL DEFAULT TRUE,
  is_substitute BOOLEAN NOT NULL DEFAULT FALSE,
  is_captain BOOLEAN NOT NULL DEFAULT FALSE,
  is_wicketkeeper BOOLEAN NOT NULL DEFAULT FALSE,
  batting_position INTEGER
);

CREATE INDEX IF NOT EXISTS idx_match_players_match_id ON public.match_players(match_id);

-- 12. innings
CREATE TABLE IF NOT EXISTS public.innings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  innings_number INTEGER NOT NULL,
  batting_team_side TEXT NOT NULL CHECK (batting_team_side IN ('A', 'B')),
  bowling_team_side TEXT NOT NULL CHECK (bowling_team_side IN ('A', 'B')),
  target_runs INTEGER,
  total_runs INTEGER NOT NULL DEFAULT 0,
  total_wickets INTEGER NOT NULL DEFAULT 0,
  legal_balls INTEGER NOT NULL DEFAULT 0,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  is_declared BOOLEAN NOT NULL DEFAULT FALSE,
  closure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (match_id, innings_number)
);

-- 13. deliveries (event-sourced ball-by-ball ledger)
CREATE TABLE IF NOT EXISTS public.deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  innings_number INTEGER NOT NULL,
  sequence_no INTEGER NOT NULL,
  idempotency_key TEXT NOT NULL,
  over_number INTEGER NOT NULL,
  ball_in_over INTEGER NOT NULL,
  striker_id TEXT NOT NULL,
  non_striker_id TEXT NOT NULL,
  bowler_id TEXT NOT NULL,
  runs_off_bat INTEGER NOT NULL DEFAULT 0,
  extra_type TEXT, -- wide | no_ball | bye | leg_bye | penalty | custom | null
  extra_runs INTEGER NOT NULL DEFAULT 0,
  is_legal_delivery BOOLEAN NOT NULL DEFAULT TRUE,
  is_boundary_four BOOLEAN NOT NULL DEFAULT FALSE,
  is_boundary_six BOOLEAN NOT NULL DEFAULT FALSE,
  is_dead_ball BOOLEAN NOT NULL DEFAULT FALSE,
  ground_rule_event TEXT,
  commentary TEXT,
  is_voided BOOLEAN NOT NULL DEFAULT FALSE,
  corrected_by_id UUID,
  correction_reason TEXT,
  client_timestamp TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (match_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_deliveries_match_seq ON public.deliveries(match_id, sequence_no);

-- 14. wickets
CREATE TABLE IF NOT EXISTS public.wickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  delivery_id UUID NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
  innings_number INTEGER NOT NULL,
  dismissal_type TEXT NOT NULL,
  dismissed_player_id TEXT NOT NULL,
  bowler_id TEXT,
  fielder_id TEXT,
  additional_runs INTEGER NOT NULL DEFAULT 0,
  is_retired_hurt BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. match_events (commentary, milestones, announcements, corrections)
CREATE TABLE IF NOT EXISTS public.match_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  innings_number INTEGER,
  event_type TEXT NOT NULL, -- commentary | milestone | correction | status_change | ground_rule
  title TEXT,
  description TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. match_snapshots (cached authoritative MatchState for fast spectator load)
CREATE TABLE IF NOT EXISTS public.match_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL UNIQUE REFERENCES public.matches(id) ON DELETE CASCADE,
  sequence_no INTEGER NOT NULL DEFAULT 0,
  state JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. scoring_sessions (single active scoring device lock + transfer)
CREATE TABLE IF NOT EXISTS public.scoring_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL UNIQUE REFERENCES public.matches(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  device_label TEXT,
  last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '5 minutes'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. tournament_teams
CREATE TABLE IF NOT EXISTS public.tournament_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  group_name TEXT,
  UNIQUE (tournament_id, team_id)
);

-- 19. tournament_fixtures
CREATE TABLE IF NOT EXISTS public.tournament_fixtures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  match_id UUID REFERENCES public.matches(id) ON DELETE SET NULL,
  stage TEXT NOT NULL DEFAULT 'league', -- group | league | semi_final | final
  round_number INTEGER DEFAULT 1,
  team_a_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  team_b_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  scheduled_at TIMESTAMPTZ,
  venue_id UUID REFERENCES public.venues(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'scheduled'
);

-- 20. tournament_standings
CREATE TABLE IF NOT EXISTS public.tournament_standings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  group_name TEXT,
  played INTEGER NOT NULL DEFAULT 0,
  won INTEGER NOT NULL DEFAULT 0,
  lost INTEGER NOT NULL DEFAULT 0,
  tied INTEGER NOT NULL DEFAULT 0,
  no_result INTEGER NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 0,
  net_run_rate NUMERIC(6, 3) NOT NULL DEFAULT 0.000,
  runs_for INTEGER NOT NULL DEFAULT 0,
  overs_faced NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
  runs_against INTEGER NOT NULL DEFAULT 0,
  overs_bowled NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
  UNIQUE (tournament_id, team_id)
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE public.match_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.innings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scoring_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_fixtures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_standings ENABLE ROW LEVEL SECURITY;

-- Public read-only policies (spectators, viewers)
CREATE POLICY "Public read match_presets" ON public.match_presets FOR SELECT USING (true);
CREATE POLICY "Public read venues" ON public.venues FOR SELECT USING (true);
CREATE POLICY "Public read tournaments" ON public.tournaments FOR SELECT USING (true);
CREATE POLICY "Public read teams" ON public.teams FOR SELECT USING (true);
CREATE POLICY "Public read players" ON public.players FOR SELECT USING (true);
CREATE POLICY "Public read team_players" ON public.team_players FOR SELECT USING (true);
CREATE POLICY "Public read matches" ON public.matches FOR SELECT USING (true);
CREATE POLICY "Public read match_configurations" ON public.match_configurations FOR SELECT USING (true);
CREATE POLICY "Public read match_teams" ON public.match_teams FOR SELECT USING (true);
CREATE POLICY "Public read match_players" ON public.match_players FOR SELECT USING (true);
CREATE POLICY "Public read innings" ON public.innings FOR SELECT USING (true);
CREATE POLICY "Public read deliveries" ON public.deliveries FOR SELECT USING (true);
CREATE POLICY "Public read wickets" ON public.wickets FOR SELECT USING (true);
CREATE POLICY "Public read match_events" ON public.match_events FOR SELECT USING (true);
CREATE POLICY "Public read match_snapshots" ON public.match_snapshots FOR SELECT USING (true);
CREATE POLICY "Public read scoring_sessions" ON public.scoring_sessions FOR SELECT USING (true);
CREATE POLICY "Public read tournament_teams" ON public.tournament_teams FOR SELECT USING (true);
CREATE POLICY "Public read tournament_fixtures" ON public.tournament_fixtures FOR SELECT USING (true);
CREATE POLICY "Public read tournament_standings" ON public.tournament_standings FOR SELECT USING (true);

-- Explicitly NO public policy on match_access: only service_role can read/write match_access!

-- ============================================================================
-- REALTIME PUBLICATION
-- ============================================================================

ALTER PUBLICATION supabase_realtime ADD TABLE public.matches;
ALTER PUBLICATION supabase_realtime ADD TABLE public.innings;
ALTER PUBLICATION supabase_realtime ADD TABLE public.deliveries;
ALTER PUBLICATION supabase_realtime ADD TABLE public.match_events;
ALTER PUBLICATION supabase_realtime ADD TABLE public.match_snapshots;
