// Shared contract between content (src/data), logic (src/lib) and UI (app, src/components).

export type Period = 'waking' | 'morning' | 'post_prayer' | 'evening' | 'sleep' | 'anytime';

export interface Category {
  id: string;
  title: string;
  titleAr: string;
  period: Period;
  /** Position in the time-of-day ordered directory (ascending). */
  order: number;
  /** Optional emoji/icon hint for UI. */
  icon?: string;
}

export interface Thikr {
  id: string;
  categoryId: string;
  arabic: string;
  transliteration: string;
  /** How many times to recite. */
  count: number;
  /** Hadith / Qur'an reference, e.g. "Al-Bukhari 6306". */
  source: string;
  /** Short note on the virtue, optional. */
  virtue?: string;
}

export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface PrayerTimesDay {
  date: Date;
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
}

export interface Coords {
  latitude: number;
  longitude: number;
  /** Human-readable label, e.g. "London, GB". */
  label?: string;
}

export type CalcMethod =
  | 'MuslimWorldLeague'
  | 'NorthAmerica'
  | 'UmmAlQura'
  | 'Egyptian'
  | 'Karachi'
  | 'Dubai'
  | 'Kuwait'
  | 'Qatar'
  | 'Singapore'
  | 'Turkey'
  | 'Tehran'
  | 'MoonsightingCommittee';

export type Madhab = 'shafi' | 'hanafi';

export type NotificationKind = 'morning' | 'evening' | 'post_prayer' | 'sleep';

export interface NotificationPref {
  enabled: boolean;
  /** Minutes after the anchor prayer (morning→Fajr, evening→Asr, post_prayer→each prayer). Ignored for sleep. */
  offsetMinutes: number;
}

export interface Settings {
  calcMethod: CalcMethod;
  madhab: Madhab;
  coords: Coords | null;
  notifications: Record<NotificationKind, NotificationPref>;
  /** Sleep reminder as "HH:mm" local time; null means Isha + 2h. */
  sleepTime: string | null;
  /** 3–5 random short-dhikr reminders between 9am and 9pm each day. */
  randomDhikr: boolean;
  /** Check GitHub Releases for a newer version (at most once a day). */
  autoCheckUpdates: boolean;
}

export interface CurrentPeriod {
  /** Main period for the "Now" screen. */
  primary: Period;
  /** True when within 30 min after any of the 5 prayers. */
  postPrayer: boolean;
  /** Most recent prayer that has started (for post-prayer card). */
  lastPrayer: PrayerName | null;
  /** When it started; null without yesterday's times before Fajr. */
  lastPrayerTime: Date | null;
  nextPrayer: { name: PrayerName; time: Date };
}
