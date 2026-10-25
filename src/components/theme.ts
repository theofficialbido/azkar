import { useColorScheme } from 'react-native';

export interface Palette {
  bg: string;
  card: string;
  cardAlt: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  onAccent: string;
  gold: string;
  /** Gold dark enough to meet text contrast on cards. */
  goldText: string;
  danger: string;
}

export const lightPalette: Palette = {
  bg: '#FAF7F0',
  card: '#FFFFFF',
  cardAlt: '#F1ECDF',
  text: '#1B2622',
  muted: '#5E6762',
  border: '#E6E0D0',
  accent: '#0F5E4F',
  onAccent: '#FFFFFF',
  gold: '#C9A54B',
  goldText: '#8C6D1F',
  danger: '#B3402F',
};

export const darkPalette: Palette = {
  bg: '#0E1412',
  card: '#17201D',
  cardAlt: '#1E2926',
  text: '#ECEFEA',
  muted: '#93A09A',
  border: '#27342F',
  accent: '#2FA58C',
  onAccent: '#06130F',
  gold: '#D8B65C',
  goldText: '#D8B65C',
  danger: '#E0705D',
};

/** Returns the palette for the current color scheme. */
export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? darkPalette : lightPalette;
}

export const FONT_AR = 'Amiri_400Regular';
export const FONT_AR_BOLD = 'Amiri_700Bold';

export const PRAYER_LABELS = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
} as const;

export function formatTime(d: Date): string {
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Subtitle describing when a category is meant to be recited. */
export const PERIOD_SUBTITLE = {
  waking: 'Upon waking up',
  morning: 'After Fajr',
  post_prayer: 'After each salah',
  evening: 'After Asr',
  sleep: 'Before sleeping',
  anytime: 'Any time',
} as const;
