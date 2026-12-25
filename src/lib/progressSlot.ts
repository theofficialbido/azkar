import type { Settings } from '../types';
import { getCurrentPeriod } from './period';
import { getPrayerTimes } from './prayerTimes';

export function localDateKey(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * The stretch of time a category's counters belong to. They reset each local day, except
 * "After Salah", which starts over at every prayer (the date alone without a location).
 */
export function progressSlot(categoryId: string, settings: Settings, now = new Date()): string {
  const { coords } = settings;
  if (categoryId !== 'post_prayer' || !coords) return localDateKey(now);
  const at = (offset: number) =>
    getPrayerTimes(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12), coords, settings);
  const { lastPrayer, lastPrayerTime } = getCurrentPeriod(now, at(0), at(1), at(-1));
  // Dated by the prayer itself, so progress after Isha carries on past midnight.
  return `${localDateKey(lastPrayerTime ?? now)}.${lastPrayer}`;
}
