import { useEffect, useMemo, useState } from 'react';
import { getCurrentPeriod } from '../lib/period';
import { getPrayerTimes } from '../lib/prayerTimes';
import type { CurrentPeriod, PrayerTimesDay, Settings } from '../types';

export interface PrayerState {
  now: Date;
  today: PrayerTimesDay;
  tomorrow: PrayerTimesDay;
  period: CurrentPeriod;
}

/** Computes yesterday/today/tomorrow prayer times and the current period; ticks every `intervalMs`. */
export function usePrayerState(settings: Settings, intervalMs = 30000): PrayerState | null {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  const { coords, calcMethod, madhab } = settings;
  const dayKey = now.toDateString();

  const days = useMemo(() => {
    if (!coords) return null;
    const base = new Date();
    const tmr = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1, 12);
    const yst = new Date(base.getFullYear(), base.getMonth(), base.getDate() - 1, 12);
    const opts = { calcMethod, madhab };
    return {
      // Yesterday matters when its Isha falls after midnight (high-latitude summers).
      yesterday: getPrayerTimes(yst, coords, opts),
      today: getPrayerTimes(base, coords, opts),
      tomorrow: getPrayerTimes(tmr, coords, opts),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coords, calcMethod, madhab, dayKey]);

  return useMemo(() => {
    if (!days) return null;
    const { today, tomorrow, yesterday } = days;
    return { now, today, tomorrow, period: getCurrentPeriod(now, today, tomorrow, yesterday) };
  }, [now, days]);
}
