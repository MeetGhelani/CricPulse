export type ThemeId =
  | 'terracotta-pitch'
  | 'sage-pavilion'
  | 'indigo-chalk'
  | 'cricpulse-neon'
  | 'obsidian-amber'
  | 'emerald-copper'
  | 'cobalt-volt';

export type ThemePreference = ThemeId | 'system';

export interface ThemeOption {
  id: ThemeId;
  name: string;
  mode: 'light' | 'dark';
  description: string;
  swatch: {
    primary: string;
    bg: string;
    surface: string;
    text: string;
  };
  vars: Record<string, string>;
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'terracotta-pitch',
    name: 'Terracotta Pitch',
    mode: 'light',
    description: 'Warm limestone canvas, espresso typography, and clay-terracotta sports accents.',
    swatch: { primary: '#C2410C', bg: '#F6F3EC', surface: '#FFFFFF', text: '#1B1A17' },
    vars: {
      '--cp-primary': '#C2410C',
      '--cp-primary-hover': '#9A3412',
      '--cp-primary-fg': '#FFFFFF',
      '--cp-bg': '#F6F3EC',
      '--cp-surface': '#FFFFFF',
      '--cp-surface-2': '#ECE7DC',
      '--cp-text': '#1B1A17',
      '--cp-text-muted': '#6B655C',
      '--cp-border': '#DFD8CA',
      '--cp-success': '#15803D',
      '--cp-warning': '#B45309',
      '--cp-danger': '#B91C1C',
    },
  },
  {
    id: 'sage-pavilion',
    name: 'Sage Pavilion',
    mode: 'light',
    description: 'Eucalyptus linen surfaces, deep pine text, and refined verdigris highlights.',
    swatch: { primary: '#0D7A5F', bg: '#F1F5F2', surface: '#FFFFFF', text: '#14241E' },
    vars: {
      '--cp-primary': '#0D7A5F',
      '--cp-primary-hover': '#095D48',
      '--cp-primary-fg': '#FFFFFF',
      '--cp-bg': '#F1F5F2',
      '--cp-surface': '#FFFFFF',
      '--cp-surface-2': '#E3ECE6',
      '--cp-text': '#14241E',
      '--cp-text-muted': '#556B62',
      '--cp-border': '#D0DFD5',
      '--cp-success': '#15803D',
      '--cp-warning': '#B45309',
      '--cp-danger': '#BE123C',
    },
  },
  {
    id: 'indigo-chalk',
    name: 'Indigo Chalk',
    mode: 'light',
    description: 'Alabaster-chalk backdrop with obsidian-plum type and royal violet accents.',
    swatch: { primary: '#5B21B6', bg: '#F5F4F8', surface: '#FFFFFF', text: '#1A1625' },
    vars: {
      '--cp-primary': '#5B21B6',
      '--cp-primary-hover': '#4C1D95',
      '--cp-primary-fg': '#FFFFFF',
      '--cp-bg': '#F5F4F8',
      '--cp-surface': '#FFFFFF',
      '--cp-surface-2': '#EAE7F2',
      '--cp-text': '#1A1625',
      '--cp-text-muted': '#645E73',
      '--cp-border': '#DDD8EA',
      '--cp-success': '#15803D',
      '--cp-warning': '#B45309',
      '--cp-danger': '#BE123C',
    },
  },
  {
    id: 'cricpulse-neon',
    name: 'CricPulse Neon',
    mode: 'dark',
    description: 'Cosmic navy (#0B0B1F) with balanced electric violet, magenta, and blaze orange.',
    swatch: { primary: '#7C3AED', bg: '#0B0B1F', surface: '#13132E', text: '#F3F2FA' },
    vars: {
      '--cp-primary': '#7C3AED',
      '--cp-primary-hover': '#9333EA',
      '--cp-primary-fg': '#FFFFFF',
      '--cp-accent-2': '#FF6B00',
      '--cp-bg': '#0B0B1F',
      '--cp-surface': '#13132E',
      '--cp-surface-2': '#1B1A3D',
      '--cp-text': '#F3F2FA',
      '--cp-text-muted': '#A6A0C8',
      '--cp-border': '#282552',
      '--cp-success': '#22C55E',
      '--cp-warning': '#FF6B00',
      '--cp-danger': '#F43F5E',
    },
  },
  {
    id: 'obsidian-amber',
    name: 'Obsidian & Saffron',
    mode: 'dark',
    description: 'Deep carbon-obsidian layers with warm ivory type and burnished saffron gold.',
    swatch: { primary: '#E59A1A', bg: '#0D0F12', surface: '#16191F', text: '#F5F3EE' },
    vars: {
      '--cp-primary': '#E59A1A',
      '--cp-primary-hover': '#F5AD2E',
      '--cp-primary-fg': '#0D0F12',
      '--cp-bg': '#0D0F12',
      '--cp-surface': '#16191F',
      '--cp-surface-2': '#1F242D',
      '--cp-text': '#F5F3EE',
      '--cp-text-muted': '#9CA3AF',
      '--cp-border': '#2A303B',
      '--cp-success': '#34D399',
      '--cp-warning': '#FBBF24',
      '--cp-danger': '#F87171',
    },
  },
  {
    id: 'emerald-copper',
    name: 'Pitch & Copper',
    mode: 'dark',
    description: 'Nocturnal turf surfaces paired with metallic copper-coral accents.',
    swatch: { primary: '#E07A5F', bg: '#091412', surface: '#10211E', text: '#ECF7F4' },
    vars: {
      '--cp-primary': '#E07A5F',
      '--cp-primary-hover': '#EB8F77',
      '--cp-primary-fg': '#091412',
      '--cp-bg': '#091412',
      '--cp-surface': '#10211E',
      '--cp-surface-2': '#172E2A',
      '--cp-text': '#ECF7F4',
      '--cp-text-muted': '#93B2A9',
      '--cp-border': '#23423C',
      '--cp-success': '#4ADE80',
      '--cp-warning': '#FBBF24',
      '--cp-danger': '#FB7185',
    },
  },
  {
    id: 'cobalt-volt',
    name: 'Floodlight Volt',
    mode: 'dark',
    description: 'Deep midnight-indigo broadcast arena with crisp mint-emerald highlights.',
    swatch: { primary: '#10B981', bg: '#0B0F1A', surface: '#131A2B', text: '#F3F6FC' },
    vars: {
      '--cp-primary': '#10B981',
      '--cp-primary-hover': '#34D399',
      '--cp-primary-fg': '#07130F',
      '--cp-bg': '#0B0F1A',
      '--cp-surface': '#131A2B',
      '--cp-surface-2': '#1C253B',
      '--cp-text': '#F3F6FC',
      '--cp-text-muted': '#94A3B8',
      '--cp-border': '#283450',
      '--cp-success': '#34D399',
      '--cp-warning': '#FBBF24',
      '--cp-danger': '#F87171',
    },
  },
];

export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'cricpulse-neon';
export const THEME_STORAGE_KEY = 'cricpulse_theme_pref';

export function resolveTheme(pref: string | null | undefined, prefersDark = false): ThemeOption {
  if (pref === 'system') {
    const id: ThemeId = prefersDark ? 'cricpulse-neon' : 'terracotta-pitch';
    return THEME_OPTIONS.find((t) => t.id === id) ?? THEME_OPTIONS[3];
  }
  return THEME_OPTIONS.find((t) => t.id === pref) ?? THEME_OPTIONS.find((t) => t.id === DEFAULT_THEME_PREFERENCE)!;
}
