export type ThemeId =
  | 'classic-sport'
  | 'emerald-cricket'
  | 'warm-championship'
  | 'midnight-arena'
  | 'emerald-night'
  | 'championship-gold';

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
    id: 'classic-sport',
    name: 'Classic Sport',
    mode: 'light',
    description: 'Crisp white surfaces, soft blue-gray canvas, and energetic blue actions.',
    swatch: { primary: '#2563EB', bg: '#F5F7FB', surface: '#FFFFFF', text: '#172033' },
    vars: {
      '--cp-primary': '#2563EB',
      '--cp-primary-hover': '#1D4ED8',
      '--cp-primary-fg': '#FFFFFF',
      '--cp-bg': '#F5F7FB',
      '--cp-surface': '#FFFFFF',
      '--cp-surface-2': '#EFF3F8',
      '--cp-text': '#172033',
      '--cp-text-muted': '#64748B',
      '--cp-border': '#E2E8F0',
      '--cp-success': '#16A34A',
      '--cp-warning': '#D97706',
      '--cp-danger': '#DC2626',
    },
  },
  {
    id: 'emerald-cricket',
    name: 'Emerald Cricket',
    mode: 'light',
    description: 'Fresh, understated cricket-inspired palette with natural green-tinted neutrals.',
    swatch: { primary: '#0F766E', bg: '#F3F8F6', surface: '#FFFFFF', text: '#18332F' },
    vars: {
      '--cp-primary': '#0F766E',
      '--cp-primary-hover': '#115E59',
      '--cp-primary-fg': '#FFFFFF',
      '--cp-bg': '#F3F8F6',
      '--cp-surface': '#FFFFFF',
      '--cp-surface-2': '#E8F2EF',
      '--cp-text': '#18332F',
      '--cp-text-muted': '#647A74',
      '--cp-border': '#D8E7E1',
      '--cp-success': '#15803D',
      '--cp-warning': '#B7791F',
      '--cp-danger': '#C2413B',
    },
  },
  {
    id: 'warm-championship',
    name: 'Warm Championship',
    mode: 'light',
    description: 'Editorial warm ivory backgrounds with restrained championship-gold accents.',
    swatch: { primary: '#B7791F', bg: '#F7F5F0', surface: '#FFFFFF', text: '#28251F' },
    vars: {
      '--cp-primary': '#B7791F',
      '--cp-primary-hover': '#946015',
      '--cp-primary-fg': '#FFFFFF',
      '--cp-bg': '#F7F5F0',
      '--cp-surface': '#FFFFFF',
      '--cp-surface-2': '#F0EDE5',
      '--cp-text': '#28251F',
      '--cp-text-muted': '#777166',
      '--cp-border': '#E7E1D5',
      '--cp-success': '#25845C',
      '--cp-warning': '#C47B20',
      '--cp-danger': '#C44C45',
    },
  },
  {
    id: 'midnight-arena',
    name: 'Midnight Arena',
    mode: 'dark',
    description: 'Deep navy broadcast surfaces with clean blue highlights and crisp white scores.',
    swatch: { primary: '#3B82F6', bg: '#0B1120', surface: '#111C30', text: '#F1F5F9' },
    vars: {
      '--cp-primary': '#3B82F6',
      '--cp-primary-hover': '#60A5FA',
      '--cp-primary-fg': '#FFFFFF',
      '--cp-bg': '#0B1120',
      '--cp-surface': '#111C30',
      '--cp-surface-2': '#18253B',
      '--cp-text': '#F1F5F9',
      '--cp-text-muted': '#94A3B8',
      '--cp-border': '#26354D',
      '--cp-success': '#22C55E',
      '--cp-warning': '#F59E0B',
      '--cp-danger': '#F87171',
    },
  },
  {
    id: 'emerald-night',
    name: 'Emerald Night',
    mode: 'dark',
    description: 'Deep forest-green surfaces with restrained emerald highlights for long sessions.',
    swatch: { primary: '#34D399', bg: '#0C1715', surface: '#14231F', text: '#ECFDF5' },
    vars: {
      '--cp-primary': '#34D399',
      '--cp-primary-hover': '#6EE7B7',
      '--cp-primary-fg': '#0C1715',
      '--cp-bg': '#0C1715',
      '--cp-surface': '#14231F',
      '--cp-surface-2': '#1C302A',
      '--cp-text': '#ECFDF5',
      '--cp-text-muted': '#9BB8AC',
      '--cp-border': '#29453B',
      '--cp-success': '#4ADE80',
      '--cp-warning': '#FBBF24',
      '--cp-danger': '#FB7185',
    },
  },
  {
    id: 'championship-gold',
    name: 'Championship Gold',
    mode: 'dark',
    description: 'Deep charcoal surfaces with warm gold accents for premier tournaments.',
    swatch: { primary: '#D6A84F', bg: '#141414', surface: '#1D1D1D', text: '#F5F1E8' },
    vars: {
      '--cp-primary': '#D6A84F',
      '--cp-primary-hover': '#E5BD70',
      '--cp-primary-fg': '#141414',
      '--cp-bg': '#141414',
      '--cp-surface': '#1D1D1D',
      '--cp-surface-2': '#282722',
      '--cp-text': '#F5F1E8',
      '--cp-text-muted': '#A8A397',
      '--cp-border': '#39362F',
      '--cp-success': '#4ADE80',
      '--cp-warning': '#FBBF24',
      '--cp-danger': '#F87171',
    },
  },
];

export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'classic-sport';
export const THEME_STORAGE_KEY = 'cricpulse_theme_pref';

export function resolveTheme(pref: string | null | undefined, prefersDark = false): ThemeOption {
  if (pref === 'system') {
    const id: ThemeId = prefersDark ? 'midnight-arena' : 'classic-sport';
    return THEME_OPTIONS.find((t) => t.id === id) ?? THEME_OPTIONS[0];
  }
  return THEME_OPTIONS.find((t) => t.id === pref) ?? THEME_OPTIONS[0];
}
