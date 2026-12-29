'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Minimize2,
  Moon,
  Palette,
  Radio,
  Sun,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useLiveMatch } from '@/lib/hooks/useLiveMatch';
import type { MatchRecord, MatchState } from '@/types/cricket';
import { CricPulseLogo } from '@/components/CricPulseLogo';
import { CelebrationOverlay } from '@/components/CelebrationOverlay';
import { isSoundEnabled, playKeyTick, setSoundEnabled } from '@/lib/audio/sound-engine';
import {
  DEFAULT_TV_PREFS,
  TV_PREFS_CHANNEL,
  TV_PREFS_KEY,
  loadTvPrefs,
  type TvDisplayPrefs,
} from '@/lib/tv-display-prefs';

interface TvTheme {
  id: string;
  name: string;
  mode: 'light' | 'dark';
  bg: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accent2?: string;
  accentFg: string;
  success: string;
  danger: string;
}

const TV_THEMES: TvTheme[] = [
  {
    id: 'daylight-crisp',
    name: 'Daylight Crisp',
    mode: 'light',
    bg: '#FFFFFF',
    surface: '#F1F5F9',
    border: '#CBD5E1',
    text: '#0F172A',
    muted: '#475569',
    accent: '#1D4ED8',
    accentFg: '#FFFFFF',
    success: '#15803D',
    danger: '#DC2626',
  },
  {
    id: 'sunlight-gold',
    name: 'Sunlight Ivory',
    mode: 'light',
    bg: '#FFFDF7',
    surface: '#F5EFE0',
    border: '#DDD3BC',
    text: '#111827',
    muted: '#4B5563',
    accent: '#B45309',
    accentFg: '#FFFFFF',
    success: '#15803D',
    danger: '#B91C1C',
  },
  {
    id: 'outdoor-emerald',
    name: 'Outdoor Emerald',
    mode: 'light',
    bg: '#F4FBF7',
    surface: '#E2F3EA',
    border: '#BBE0CD',
    text: '#06281E',
    muted: '#2D5A4B',
    accent: '#047857',
    accentFg: '#FFFFFF',
    success: '#15803D',
    danger: '#DC2626',
  },
  {
    id: 'cricpulse-neon',
    name: 'CricPulse Neon',
    mode: 'dark',
    bg: '#0B0B1F',
    surface: '#12122E',
    border: '#2B2659',
    text: '#FFFFFF',
    muted: '#C7C1E6',
    accent: '#6A00FF',
    accent2: '#FF6B00',
    accentFg: '#FFFFFF',
    success: '#22C55E',
    danger: '#F43F5E',
  },
  {
    id: 'stadium-night',
    name: 'Stadium Night',
    mode: 'dark',
    bg: '#090E1A',
    surface: '#111B2E',
    border: '#233454',
    text: '#F8FAFC',
    muted: '#CBD5E1',
    accent: '#38BDF8',
    accentFg: '#090E1A',
    success: '#4ADE80',
    danger: '#F87171',
  },
  {
    id: 'floodlight-gold',
    name: 'Floodlight Gold',
    mode: 'dark',
    bg: '#0D0D0F',
    surface: '#18181C',
    border: '#2E2E36',
    text: '#FAF7F0',
    muted: '#D4D0C5',
    accent: '#F59E0B',
    accentFg: '#0D0D0F',
    success: '#4ADE80',
    danger: '#F87171',
  },
  {
    id: 'turf-led',
    name: 'Turf LED',
    mode: 'dark',
    bg: '#071410',
    surface: '#0F241D',
    border: '#1F4538',
    text: '#ECFDF5',
    muted: '#A7F3D0',
    accent: '#34D399',
    accentFg: '#071410',
    success: '#4ADE80',
    danger: '#FB7185',
  },
];

const TV_THEME_KEY = 'cricpulse_tv_theme_id';

export function FullscreenClient({
  matchId,
  initialMatch,
  initialState,
}: {
  matchId: string;
  initialMatch: MatchRecord | null;
  initialState: MatchState | null;
}) {
  const { match, state, loading, error } = useLiveMatch(matchId, { initialMatch, initialState });
  const [tvThemeId, setTvThemeId] = useState<string>('cricpulse-neon');
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [localPrefs, setLocalPrefs] = useState<TvDisplayPrefs>(DEFAULT_TV_PREFS);
  const [soundOn, setSoundOn] = useState(true);

  useEffect(() => {
    setSoundOn(isSoundEnabled());
    const saved = window.localStorage.getItem(TV_THEME_KEY);
    if (saved && TV_THEMES.some((t) => t.id === saved)) {
      setTvThemeId(saved);
    }
    setLocalPrefs(loadTvPrefs());

    const onStorage = (e: StorageEvent) => {
      if (e.key === TV_PREFS_KEY) setLocalPrefs(loadTvPrefs());
    };
    window.addEventListener('storage', onStorage);

    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel(TV_PREFS_CHANNEL);
      ch.onmessage = (ev) => {
        if (ev.data) setLocalPrefs({ ...DEFAULT_TV_PREFS, ...ev.data });
      };
    } catch {
      // ignore if unsupported
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      ch?.close();
    };
  }, []);

  const selectTheme = (id: string) => {
    setTvThemeId(id);
    window.localStorage.setItem(TV_THEME_KEY, id);
    setThemeMenuOpen(false);
  };

  const t = TV_THEMES.find((x) => x.id === tvThemeId) ?? TV_THEMES[3];
  const prefs: TvDisplayPrefs = match?.config.tvDisplayPrefs
    ? { ...DEFAULT_TV_PREFS, ...match.config.tvDisplayPrefs }
    : localPrefs;

  if (loading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center text-lg font-semibold"
        style={{ backgroundColor: t.bg, color: t.text }}
      >
        Loading TV Scoreboard...
      </div>
    );
  }

  if (error || !match || !state) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-3 p-6 text-center"
        style={{ backgroundColor: t.bg, color: t.text }}
      >
        <div className="text-lg font-bold" style={{ color: t.danger }}>
          {error ?? 'Match not found'}
        </div>
        <Link href="/matches" className="text-sm underline" style={{ color: t.accent }}>
          Back to Matches
        </Link>
      </div>
    );
  }

  const inn = state.innings[state.currentInningsNumber];
  const prevInn = state.currentInningsNumber > 1 ? state.innings[state.currentInningsNumber - 1] : null;
  const battingTeam = inn ? match.teams[inn.battingSide] : match.teams.A;
  const bowlingTeam = inn ? match.teams[inn.bowlingSide] : match.teams.B;
  const striker = inn?.strikerId ? inn.batters[inn.strikerId] : null;
  const nonStriker = inn?.nonStrikerId ? inn.batters[inn.nonStrikerId] : null;
  const bowler = inn?.currentBowlerId ? inn.bowlers[inn.currentBowlerId] : null;
  const incomingBatter = inn?.incomingBatterId ? inn.batters[inn.incomingBatterId] : null;
  const activePartnership = inn?.partnerships.at(-1) ?? null;
  const lastWicket = inn?.fallOfWickets.at(-1) ?? null;
  const lastWicketBatter = lastWicket ? inn?.batters[lastWicket.dismissedPlayerId] : null;
  const projectedScore =
    inn &&
    inn.inningsNumber === 1 &&
    !inn.isCompleted &&
    match.config.oversPerInnings !== null &&
    inn.legalBalls > 0
      ? Math.round(inn.currentRunRate * match.config.oversPerInnings)
      : null;
  const activeDt =
    inn?.doubleTrouble?.find((d) => d.status === 'in_progress') ??
    inn?.doubleTrouble?.at(-1) ??
    null;
  const tossWinnerTeam = match.teams[match.tossWinnerSide ?? 'A'];
  const controlsPinned = themeMenuOpen;

  const currentInnDeliveries = match.deliveries.filter(
    (d) => d.inningsNumber === state.currentInningsNumber && !d.isVoided
  );
  const isInningsIdle = currentInnDeliveries.length === 0 && !state.resultSummary;
  const isPreMatchShowcase = isInningsIdle && state.currentInningsNumber === 1;
  const isInningsBreakShowcase =
    isInningsIdle && state.currentInningsNumber > 1 && Boolean(prevInn);

  const prevTopBatters = prevInn
    ? Object.values(prevInn.batters)
        .filter((b) => b.balls > 0 || b.runs > 0)
        .sort((a, b) => b.runs - a.runs || a.balls - b.balls)
        .slice(0, 2)
    : [];
  const prevTopBowlers = prevInn
    ? Object.values(prevInn.bowlers)
        .filter((b) => b.legalBalls > 0 || b.runsConceded > 0)
        .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)
        .slice(0, 2)
    : [];

  const lightThemes = TV_THEMES.filter((x) => x.mode === 'light');
  const darkThemes = TV_THEMES.filter((x) => x.mode === 'dark');

  return (
    <div
      className="min-h-screen p-3.5 sm:p-8 lg:p-10 flex flex-col justify-start lg:justify-between gap-4 sm:gap-6 transition-colors duration-200"
      style={{ backgroundColor: t.bg, color: t.text }}
    >
      <CelebrationOverlay
        deliveries={match.deliveries}
        freeHitEnabled={match.config.bowling.freeHitOnNoBall}
      />
      {/* Top Bar */}
      <div
        className="flex items-center justify-between border-b pb-3 sm:pb-4 gap-2 sm:gap-3"
        style={{ borderColor: t.border }}
      >
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <CricPulseLogo showWordmark={false} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span
                className="px-2 py-0.5 sm:px-3 sm:py-1 rounded font-black text-[10px] sm:text-sm uppercase shrink-0"
                style={{ backgroundColor: t.accent, color: t.accentFg }}
              >
                {match.config.formatLabel || 'LIVE'}
              </span>
              <span
                className="sm:hidden inline-flex items-center gap-1 font-bold text-[10px] uppercase shrink-0"
                style={{ color: t.success }}
              >
                <Radio className="w-3 h-3" /> {state.status}
              </span>
              <span className="hidden sm:inline text-2xl font-bold tracking-tight truncate">
                {match.name}
              </span>
            </div>
            <div className="sm:hidden text-sm font-bold tracking-tight truncate mt-0.5">
              {match.name}
            </div>
            {prefs.showVenueToss && (
              <div className="text-[11px] sm:text-sm font-medium truncate mt-0.5" style={{ color: t.muted }}>
                {match.venueName ? `${match.venueName} • ` : ''}
                {tossWinnerTeam.shortName} chose to {match.tossDecision ?? 'bat'}
              </div>
            )}
          </div>
        </div>

        <div className="group relative flex items-center gap-1.5 sm:gap-2.5 shrink-0 py-1 -my-1 sm:pl-4">
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 font-bold text-sm uppercase transition-opacity duration-200 ${
              controlsPinned ? 'sm:opacity-0' : 'sm:group-hover:opacity-0'
            }`}
            style={{ color: t.success }}
          >
            <Radio className="w-4 h-4" /> {state.status}
          </span>

          <div
            className={`flex items-center gap-1.5 sm:gap-2 whitespace-nowrap sm:absolute sm:right-0 sm:top-1/2 sm:-translate-y-1/2 transition-opacity duration-200 ${
              controlsPinned
                ? 'opacity-100 pointer-events-auto'
                : 'opacity-100 sm:opacity-0 sm:pointer-events-none sm:group-hover:opacity-100 sm:group-hover:pointer-events-auto sm:focus-within:opacity-100 sm:focus-within:pointer-events-auto'
            }`}
            style={{ backgroundColor: t.bg }}
          >
            {/* TV Theme Switcher */}
            <div className="relative">
            <button
              type="button"
              onClick={() => setThemeMenuOpen((v) => !v)}
              className="min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: t.surface,
                borderColor: t.border,
                color: t.text,
              }}
            >
              {t.mode === 'light' ? (
                <Sun className="w-4 h-4" style={{ color: t.accent }} />
              ) : (
                <Moon className="w-4 h-4" style={{ color: t.accent }} />
              )}
              <span className="hidden sm:inline">{t.name}</span>
              <Palette className="w-3.5 h-3.5 opacity-70" />
            </button>

            {themeMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setThemeMenuOpen(false)} />
                <div
                  className="absolute right-0 top-full mt-2 w-64 rounded-xl border shadow-2xl p-3 z-50 space-y-3"
                  style={{
                    backgroundColor: t.surface,
                    borderColor: t.border,
                    color: t.text,
                  }}
                >
                  <div>
                    <div
                      className="text-[10px] font-bold uppercase tracking-wider mb-1.5 flex items-center gap-1"
                      style={{ color: t.muted }}
                    >
                      <Sun className="w-3 h-3" /> Day / Light Themes
                    </div>
                    <div className="space-y-1">
                      {lightThemes.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => selectTheme(opt.id)}
                          className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                          style={
                            opt.id === t.id
                              ? { backgroundColor: t.accent, color: t.accentFg }
                              : undefined
                          }
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/20"
                              style={{ backgroundColor: opt.bg }}
                            />
                            {opt.name}
                          </span>
                          {opt.id === t.id && <Check className="w-3.5 h-3.5" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="border-t pt-2" style={{ borderColor: t.border }}>
                    <div
                      className="text-[10px] font-bold uppercase tracking-wider mb-1.5 flex items-center gap-1"
                      style={{ color: t.muted }}
                    >
                      <Moon className="w-3 h-3" /> Night / Dark Themes
                    </div>
                    <div className="space-y-1">
                      {darkThemes.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => selectTheme(opt.id)}
                          className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                          style={
                            opt.id === t.id
                              ? { backgroundColor: t.accent, color: t.accentFg }
                              : undefined
                          }
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/25"
                              style={{ backgroundColor: opt.bg }}
                            />
                            {opt.name}
                          </span>
                          {opt.id === t.id && <Check className="w-3.5 h-3.5" />}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              setSoundEnabled(next);
              if (next) playKeyTick();
            }}
            aria-label={soundOn ? 'Mute celebration sound' : 'Enable celebration sound'}
            title={soundOn ? 'Sound On' : 'Sound Muted'}
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg border cursor-pointer"
            style={{ backgroundColor: t.surface, borderColor: t.border, color: t.text }}
          >
            {soundOn ? (
              <Volume2 className="w-4 h-4" style={{ color: t.accent }} />
            ) : (
              <VolumeX className="w-4 h-4" style={{ color: t.muted }} />
            )}
          </button>

          <Link
            href={`/matches/${match.publicId}`}
            aria-label="Back to match page"
            title="Back to match page"
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg border"
            style={{ backgroundColor: t.surface, borderColor: t.border, color: t.text }}
          >
            <Minimize2 className="w-5 h-5" />
          </Link>
          </div>
        </div>
      </div>

      {isPreMatchShowcase ? (
        /* PRE-MATCH FULLSCREEN SHOWCASE */
        <div className="my-auto py-3 sm:py-6 space-y-5 sm:space-y-8">
          <div className="text-center space-y-2 sm:space-y-3">
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs sm:text-sm font-black uppercase tracking-widest border"
              style={{
                backgroundColor: t.surface,
                borderColor: t.accent,
                color: t.accent,
              }}
            >
              <Radio className="w-3.5 h-3.5" /> Match Starting Soon
            </span>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-8 pt-1">
              <div className="flex items-center gap-3">
                <span
                  className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center font-black text-base sm:text-xl shrink-0"
                  style={{ backgroundColor: t.accent, color: t.accentFg }}
                >
                  {match.teams.A.shortName}
                </span>
                <span className="text-xl sm:text-4xl lg:text-5xl font-black tracking-tight">
                  {match.teams.A.name}
                </span>
              </div>
              <span
                className="text-sm sm:text-2xl font-black uppercase tracking-widest"
                style={{ color: t.muted }}
              >
                VS
              </span>
              <div className="flex items-center gap-3">
                <span
                  className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center font-black text-base sm:text-xl text-white shrink-0"
                  style={{ backgroundColor: t.accent2 ?? t.accent }}
                >
                  {match.teams.B.shortName}
                </span>
                <span className="text-xl sm:text-4xl lg:text-5xl font-black tracking-tight">
                  {match.teams.B.name}
                </span>
              </div>
            </div>
            <div className="text-xs sm:text-lg font-semibold" style={{ color: t.muted }}>
              {tossWinnerTeam.name} won the toss and chose to {match.tossDecision ?? 'bat'} •{' '}
              {match.config.oversPerInnings ?? '∞'} overs ({match.config.ballsPerOver}b/ov)
              {match.config.doubleTrouble?.enabled
                ? ` • Double Trouble (Target ${match.config.doubleTrouble.targetRuns})`
                : ''}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 max-w-5xl mx-auto w-full">
            {[match.teams.A, match.teams.B].map((tm) => (
              <div
                key={tm.id}
                className="rounded-2xl border p-4 sm:p-6 space-y-3"
                style={{ backgroundColor: t.surface, borderColor: t.border }}
              >
                <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: t.border }}>
                  <span className="font-black text-sm sm:text-lg uppercase tracking-wide">
                    {tm.name} ({tm.shortName})
                  </span>
                  <span className="text-xs font-semibold" style={{ color: t.muted }}>
                    {tm.players.length} Players
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:text-base">
                  {tm.players.map((p) => (
                    <div key={p.id} className="truncate font-medium">
                      {p.name}
                      {p.isCaptain ? (
                        <span className="ml-1 text-[10px] font-black" style={{ color: t.accent }}>
                          (C)
                        </span>
                      ) : null}
                      {p.isWicketkeeper ? (
                        <span className="ml-1 text-[10px] font-black" style={{ color: t.success }}>
                          (WK)
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : isInningsBreakShowcase && prevInn ? (
        /* INNINGS BREAK / CHASE PREVIEW FULLSCREEN SHOWCASE */
        <div className="my-auto py-3 sm:py-6 space-y-5 sm:space-y-8 max-w-5xl mx-auto w-full">
          <div className="text-center space-y-3">
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs sm:text-sm font-black uppercase tracking-widest border"
              style={{
                backgroundColor: t.surface,
                borderColor: t.accent,
                color: t.accent,
              }}
            >
              Innings Break • Chase Starting Soon
            </span>
            <div className="text-2xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight">
              <span style={{ color: t.accent2 ?? t.accent }}>{battingTeam.name}</span> need{' '}
              <span style={{ color: t.accent }}>{inn?.requiredRuns ?? 0}</span> runs from{' '}
              <span style={{ color: t.accent }}>{inn?.ballsRemaining ?? '∞'}</span> balls
            </div>
            <div className="text-sm sm:text-xl font-mono font-bold" style={{ color: t.muted }}>
              Target: {inn?.targetRuns ?? prevInn.totalRuns + 1} • Required Run Rate:{' '}
              {inn?.requiredRunRate?.toFixed(2) ?? '—'}
            </div>
          </div>

          <div
            className="rounded-2xl border p-4 sm:p-7 space-y-4"
            style={{ backgroundColor: t.surface, borderColor: t.border }}
          >
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"
              style={{ borderColor: t.border }}
            >
              <span className="text-xs sm:text-base font-bold uppercase tracking-wider" style={{ color: t.muted }}>
                1st Innings Summary
              </span>
              <span className="text-lg sm:text-3xl font-black tabular-nums">
                {match.teams[prevInn.battingSide].name} {prevInn.totalRuns}/{prevInn.totalWickets}{' '}
                <span className="text-sm sm:text-xl font-semibold" style={{ color: t.muted }}>
                  ({prevInn.oversDisplay} ov)
                </span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-base">
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.muted }}>
                  Top Batters
                </div>
                {prevTopBatters.map((b) => (
                  <div key={b.playerId} className="flex justify-between font-semibold">
                    <span className="truncate pr-2">{b.name}</span>
                    <span className="font-mono tabular-nums" style={{ color: t.accent }}>
                      {b.runs} ({b.balls})
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.muted }}>
                  Top Bowlers
                </div>
                {prevTopBowlers.map((b) => (
                  <div key={b.playerId} className="flex justify-between font-semibold">
                    <span className="truncate pr-2">{b.name}</span>
                    <span className="font-mono tabular-nums">
                      {b.wickets}-{b.runsConceded} ({b.oversDisplay})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Main Score & Crease */}
          <div className="my-auto py-2 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8 items-center">
        <div className="lg:col-span-6 space-y-2 sm:space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div
              className="text-base sm:text-2xl lg:text-3xl font-extrabold uppercase tracking-wide"
              style={{ color: t.accent2 ?? t.accent }}
            >
              {battingTeam.name} ({battingTeam.shortName})
            </div>
            {inn?.isSuperOver && (
              <span
                className="px-2.5 py-1 rounded-lg text-xs sm:text-base font-black uppercase tracking-wider"
                style={{ backgroundColor: t.accent, color: t.accentFg }}
              >
                SUPER OVER
              </span>
            )}
            {inn?.isFreeHit && (
              <span
                className="px-2.5 py-1 rounded-lg text-xs sm:text-base font-black uppercase tracking-wider"
                style={{ backgroundColor: '#EA580C', color: '#ffffff' }}
              >
                FREE HIT
              </span>
            )}
          </div>
          <div className="text-5xl sm:text-8xl lg:text-9xl font-black tabular-nums tracking-tighter leading-none">
            {inn ? `${inn.totalRuns}/${inn.totalWickets}` : '0/0'}
          </div>
          <div
            className="text-base sm:text-2xl lg:text-3xl font-mono font-bold tabular-nums"
            style={{ color: t.muted }}
          >
            Overs: {inn?.oversDisplay ?? '0.0'} / {match.config.oversPerInnings ?? '∞'} • CRR:{' '}
            {inn?.currentRunRate.toFixed(2) ?? '0.00'}
            {inn?.requiredRunRate !== null && inn?.requiredRunRate !== undefined
              ? ` • RRR: ${inn.requiredRunRate.toFixed(2)}`
              : ''}
          </div>
          {(prefs.showPartnershipExtras || (prefs.showProjectedScore && projectedScore !== null)) && (
            <div
              className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-lg lg:text-xl font-semibold tabular-nums"
              style={{ color: t.muted }}
            >
              {prefs.showPartnershipExtras && activePartnership && (
                <span>
                  Partnership:{' '}
                  <strong style={{ color: t.text }}>
                    {activePartnership.runs} ({activePartnership.balls}b)
                  </strong>
                </span>
              )}
              {prefs.showPartnershipExtras && (
                <span>
                  Extras: <strong style={{ color: t.text }}>{inn?.extras.total ?? 0}</strong>
                </span>
              )}
              {prefs.showProjectedScore && projectedScore !== null && (
                <span>
                  Projected: <strong style={{ color: t.accent }}>{projectedScore}</strong>
                </span>
              )}
            </div>
          )}
          {prefs.showLastWicket && lastWicket && (
            <div className="text-xs sm:text-base font-semibold" style={{ color: t.muted }}>
              Last Wicket:{' '}
              <strong style={{ color: t.danger }}>
                {lastWicket.dismissedPlayerName}{' '}
                {lastWicketBatter ? `${lastWicketBatter.runs} (${lastWicketBatter.balls})` : ''}
              </strong>{' '}
              • {lastWicket.oversDisplay} ov
            </div>
          )}
          {incomingBatter && (
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-lg border text-xs sm:text-base font-bold"
              style={{
                backgroundColor: t.surface,
                borderColor: t.success,
                color: t.text,
              }}
            >
              <span
                className="px-1.5 py-0.5 rounded text-[10px] sm:text-xs uppercase font-black"
                style={{ backgroundColor: t.success, color: '#ffffff' }}
              >
                Coming Next
              </span>
              <span>{incomingBatter.name}</span>
            </div>
          )}
          {prefs.showDoubleTrouble && activeDt && (
            <div
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs sm:text-base font-bold"
              style={{
                backgroundColor: t.surface,
                borderColor: t.accent,
                color: t.text,
              }}
            >
              <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" style={{ color: t.accent }} />
              <span>
                Double Trouble Over {activeDt.overNumber}: Raw {activeDt.rawRuns} / Target{' '}
                {activeDt.targetRuns} • Wkts {activeDt.qualifyingWickets} (-
                {activeDt.wicketPenalty})
              </span>
            </div>
          )}
          {prevInn && (
            <div className="text-xs sm:text-lg font-semibold" style={{ color: t.muted }}>
              1st Innings: {match.teams[prevInn.battingSide].name} {prevInn.totalRuns}/
              {prevInn.totalWickets} ({prevInn.oversDisplay} ov)
            </div>
          )}
          {inn?.targetRuns !== null && inn?.targetRuns !== undefined && !state.resultSummary && (
            <div
              className="inline-block px-3.5 py-2 rounded-xl border text-sm sm:text-2xl font-extrabold tabular-nums"
              style={{
                backgroundColor: t.surface,
                borderColor: t.accent,
                color: t.text,
              }}
            >
              Need <span style={{ color: t.accent }}>{inn.requiredRuns}</span> run
              {inn.requiredRuns === 1 ? '' : 's'} from{' '}
              <span style={{ color: t.accent }}>{inn.ballsRemaining ?? '∞'}</span> ball
              {inn.ballsRemaining === 1 ? '' : 's'} • Target {inn.targetRuns}
            </div>
          )}
          {state.resultSummary && (
            <div className="text-lg sm:text-4xl font-black" style={{ color: t.success }}>
              {state.resultSummary}
            </div>
          )}
        </div>

        <div
          className="lg:col-span-6 space-y-4 sm:space-y-6 rounded-2xl border p-4 sm:p-8 lg:p-9"
          style={{ backgroundColor: t.surface, borderColor: t.border }}
        >
          <div className="space-y-2.5 sm:space-y-4">
            <div
              className="text-[11px] sm:text-sm font-bold uppercase tracking-widest"
              style={{ color: t.muted }}
            >
              On Crease
            </div>
            {[striker, nonStriker].map((b, i) =>
              b ? (
                <div key={b.playerId} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-3 text-base sm:text-2xl lg:text-3xl">
                    <span className="font-bold truncate inline-flex items-center gap-2">
                      <span className="truncate">
                        {b.name} {i === 0 ? '*' : ''}
                      </span>
                      {inn?.incomingBatterId === b.playerId && (
                        <span
                          className="px-2 py-0.5 rounded text-[10px] sm:text-xs font-black uppercase shrink-0"
                          style={{ backgroundColor: t.success, color: '#ffffff' }}
                        >
                          Coming Next
                        </span>
                      )}
                    </span>
                    <span
                      className="font-mono font-black tabular-nums shrink-0"
                      style={{ color: t.accent }}
                    >
                      {b.runs}{' '}
                      <span className="text-xs sm:text-lg lg:text-xl font-semibold" style={{ color: t.muted }}>
                        ({b.balls})
                      </span>
                    </span>
                  </div>
                  {prefs.showBatterSecondaryStats && (
                    <div
                      className="text-[11px] sm:text-sm font-mono tabular-nums text-right"
                      style={{ color: t.muted }}
                    >
                      {b.fours}×4 • {b.sixes}×6 • SR {b.strikeRate.toFixed(1)}
                    </div>
                  )}
                </div>
              ) : null
            )}
            {!striker && !nonStriker && (
              <div className="text-sm sm:text-lg" style={{ color: t.muted }}>
                Waiting for opening batters...
              </div>
            )}
          </div>

          <div className="pt-3 sm:pt-5 border-t space-y-2 sm:space-y-3" style={{ borderColor: t.border }}>
            <div
              className="text-[11px] sm:text-sm font-bold uppercase tracking-widest"
              style={{ color: t.muted }}
            >
              Bowling ({bowlingTeam.shortName})
            </div>
            {bowler ? (
              <div className="space-y-0.5">
                <div className="flex items-center justify-between gap-3 text-base sm:text-2xl lg:text-3xl">
                  <span className="font-bold truncate">{bowler.name}</span>
                  <span className="font-mono font-black tabular-nums shrink-0">
                    {bowler.wickets}-{bowler.runsConceded}{' '}
                    <span className="text-xs sm:text-lg lg:text-xl font-semibold" style={{ color: t.muted }}>
                      ({bowler.oversDisplay})
                    </span>
                  </span>
                </div>
                {prefs.showBowlerEconomy && (
                  <div
                    className="text-[11px] sm:text-sm font-mono tabular-nums text-right"
                    style={{ color: t.muted }}
                  >
                    Econ {bowler.economy.toFixed(2)} • Maidens {bowler.maidens}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm sm:text-lg" style={{ color: t.muted }}>
                —
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Recent Balls (Fixed label, horizontally scrollable balls) */}
      {prefs.showRecentBalls && (
        <div
          className="border-t pt-3 sm:pt-5 flex items-center gap-2.5 sm:gap-3"
          style={{ borderColor: t.border }}
        >
          <span
            className="text-[11px] sm:text-sm font-bold uppercase tracking-widest shrink-0"
            style={{ color: t.muted }}
          >
            Recent
          </span>
          <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto flex-1 min-w-0 py-0.5">
            {(inn?.recentBalls ?? []).slice(-12).map((b) => (
              <span
                key={b.deliveryId}
                className="min-w-9 h-9 sm:min-w-11 sm:h-11 px-2.5 sm:px-3 rounded-lg flex items-center justify-center font-mono text-xs sm:text-base font-black shrink-0 border"
                style={
                  b.isWicket
                    ? { backgroundColor: t.danger, color: '#FFFFFF', borderColor: 'transparent' }
                    : b.isBoundary
                      ? { backgroundColor: t.accent, color: t.accentFg, borderColor: 'transparent' }
                      : { backgroundColor: t.surface, color: t.text, borderColor: t.border }
                }
              >
                {b.label}
              </span>
            ))}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
