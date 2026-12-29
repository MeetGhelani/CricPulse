export const TV_PREFS_KEY = 'cricpulse_tv_display_prefs';
export const TV_PREFS_CHANNEL = 'cricpulse_tv_prefs';

export interface TvDisplayPrefs {
  showVenueToss: boolean;
  showPartnershipExtras: boolean;
  showProjectedScore: boolean;
  showBatterSecondaryStats: boolean;
  showBowlerEconomy: boolean;
  showLastWicket: boolean;
  showDoubleTrouble: boolean;
  showRecentBalls: boolean;
}

export const DEFAULT_TV_PREFS: TvDisplayPrefs = {
  showVenueToss: true,
  showPartnershipExtras: true,
  showProjectedScore: true,
  showBatterSecondaryStats: true,
  showBowlerEconomy: true,
  showLastWicket: true,
  showDoubleTrouble: true,
  showRecentBalls: true,
};

export const TV_PREF_LABELS: Array<{ key: keyof TvDisplayPrefs; label: string }> = [
  { key: 'showVenueToss', label: 'Venue & Toss Subtitle' },
  { key: 'showPartnershipExtras', label: 'Partnership & Extras' },
  { key: 'showProjectedScore', label: 'Projected Score (1st Inn)' },
  { key: 'showBatterSecondaryStats', label: 'Batter 4s / 6s / SR' },
  { key: 'showBowlerEconomy', label: 'Bowler Economy' },
  { key: 'showLastWicket', label: 'Last Wicket' },
  { key: 'showDoubleTrouble', label: 'Double Trouble Banner' },
  { key: 'showRecentBalls', label: 'Recent Balls Strip' },
];

export function loadTvPrefs(): TvDisplayPrefs {
  if (typeof window === 'undefined') return DEFAULT_TV_PREFS;
  try {
    const raw = window.localStorage.getItem(TV_PREFS_KEY);
    return raw ? { ...DEFAULT_TV_PREFS, ...JSON.parse(raw) } : DEFAULT_TV_PREFS;
  } catch {
    return DEFAULT_TV_PREFS;
  }
}

export function saveTvPrefs(prefs: TvDisplayPrefs): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(TV_PREFS_KEY, JSON.stringify(prefs));
  try {
    const ch = new BroadcastChannel(TV_PREFS_CHANNEL);
    ch.postMessage(prefs);
    ch.close();
  } catch {
    // BroadcastChannel not supported
  }
}
