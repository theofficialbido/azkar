import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import type { Coords, Settings } from '../types';
import { CALC_METHODS } from './prayerTimes';
import { rescheduleAll } from './scheduler';

const KEY = 'azkar.settings';

export const defaultSettings: Settings = {
  calcMethod: 'MuslimWorldLeague',
  madhab: 'shafi',
  coords: null,
  notifications: {
    morning: { enabled: true, offsetMinutes: 15 },
    evening: { enabled: true, offsetMinutes: 15 },
    post_prayer: { enabled: false, offsetMinutes: 5 },
    sleep: { enabled: true, offsetMinutes: 0 },
  },
  sleepTime: null,
  randomDhikr: true,
  autoCheckUpdates: true,
};

/** Deep-merge (one level into notifications) stored/partial settings over the defaults. */
function merge(stored: Partial<Settings> | null): Settings {
  const s = stored ?? {};
  const notifications = { ...defaultSettings.notifications };
  for (const k of Object.keys(notifications) as (keyof Settings['notifications'])[]) {
    notifications[k] = { ...notifications[k], ...(s.notifications?.[k] ?? {}) };
  }
  return validate({ ...defaultSettings, ...s, notifications });
}

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** The largest reminder offset the app offers, in minutes. */
export const MAX_OFFSET = 120;
const MAX_LABEL = 100;

/** Replace corrupt or unknown persisted values with defaults so they cannot crash prayer-time math. */
function validate(s: Settings): Settings {
  const c = s.coords as Coords | null;
  const coordsOk =
    c !== null && typeof c === 'object' && isNum(c.latitude) && isNum(c.longitude) &&
    Math.abs(c.latitude) <= 90 && Math.abs(c.longitude) <= 180;
  const notifications = { ...s.notifications };
  for (const k of Object.keys(notifications) as (keyof Settings['notifications'])[]) {
    const p = notifications[k];
    notifications[k] = {
      enabled: typeof p.enabled === 'boolean' ? p.enabled : defaultSettings.notifications[k].enabled,
      offsetMinutes: isNum(p.offsetMinutes)
        ? Math.min(MAX_OFFSET, Math.max(0, p.offsetMinutes))
        : defaultSettings.notifications[k].offsetMinutes,
    };
  }
  return {
    calcMethod: CALC_METHODS.some((m) => m.value === s.calcMethod) ? s.calcMethod : defaultSettings.calcMethod,
    madhab: s.madhab === 'hanafi' ? 'hanafi' : 'shafi',
    // The label is shown as text, where anything but a string would crash the screen.
    coords: coordsOk
      ? {
          latitude: c.latitude,
          longitude: c.longitude,
          label: typeof c.label === 'string' ? c.label.slice(0, MAX_LABEL) : undefined,
        }
      : null,
    notifications,
    sleepTime: typeof s.sleepTime === 'string' && /^([01]?\d|2[0-3]):[0-5]\d$/.test(s.sleepTime) ? s.sleepTime : null,
    randomDhikr: typeof s.randomDhikr === 'boolean' ? s.randomDhikr : defaultSettings.randomDhikr,
    autoCheckUpdates:
      typeof s.autoCheckUpdates === 'boolean' ? s.autoCheckUpdates : defaultSettings.autoCheckUpdates,
  };
}

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return merge(raw ? JSON.parse(raw) : null);
  } catch {
    return merge(null);
  }
}

export async function saveSettings(s: Settings): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}

// Module-level state so every screen using the hook stays in sync.
let current: Settings = defaultSettings;
let loaded = false;
let loadPromise: Promise<void> | null = null;
const subscribers = new Set<(s: Settings) => void>();

function emit() {
  subscribers.forEach((fn) => fn(current));
}

function ensureLoaded(): Promise<void> {
  if (!loadPromise) {
    loadPromise = loadSettings().then((s) => {
      current = s;
      loaded = true;
      emit();
    });
  }
  return loadPromise;
}

/** A partial patch, or a function of the latest settings (use it when the patch depends on current values). */
export type SettingsPatch = Partial<Settings> | ((prev: Settings) => Partial<Settings>);

export function useSettings(): {
  settings: Settings;
  loading: boolean;
  update: (patch: SettingsPatch) => Promise<void>;
} {
  const [settings, setSettings] = useState<Settings>(current);
  const [loading, setLoading] = useState(!loaded);

  useEffect(() => {
    subscribers.add(setSettings);
    let active = true;
    ensureLoaded().then(() => {
      if (active) {
        setSettings(current);
        setLoading(false);
      }
    });
    return () => {
      active = false;
      subscribers.delete(setSettings);
    };
  }, []);

  const update = useCallback(async (patch: SettingsPatch) => {
    await ensureLoaded();
    const p = typeof patch === 'function' ? patch(current) : patch;
    current = merge({ ...current, ...p });
    emit();
    // Reschedule even if persisting fails, so notifications match what the UI shows.
    rescheduleAll(current).catch(() => {});
    await saveSettings(current);
  }, []);

  return { settings, loading, update };
}
