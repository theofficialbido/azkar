import type { CurrentPeriod, PrayerName, PrayerTimesDay } from '../types';

const PRAYERS: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const MIN = 60 * 1000;
const POST_PRAYER_WINDOW = 30 * MIN;
const MORNING_AFTER_SUNRISE = 3 * 60 * MIN;

interface PrayerEvent {
  name: PrayerName;
  time: Date;
  day: PrayerTimesDay;
}

const valid = (d: Date) => Number.isFinite(d.getTime());

/**
 * Determine the current time-of-day period. 'waking' is never auto-detected.
 *
 * Works on a flat timeline of prayers across yesterday/today/tomorrow, because in
 * high-latitude summers Isha (and even Maghrib) can fall after midnight.
 */
export function getCurrentPeriod(
  now: Date,
  today: PrayerTimesDay,
  tomorrow: PrayerTimesDay,
  yesterday?: PrayerTimesDay,
): CurrentPeriod {
  const t = now.getTime();
  const events: PrayerEvent[] = [];
  for (const day of [yesterday, today, tomorrow]) {
    if (!day) continue;
    for (const name of PRAYERS) {
      if (valid(day[name])) events.push({ name, time: day[name], day });
    }
  }
  events.sort((a, b) => a.time.getTime() - b.time.getTime());

  let last: PrayerEvent | null = null;
  let next: PrayerEvent | null = null;
  for (const e of events) {
    if (e.time.getTime() <= t) last = e;
    else {
      next = e;
      break;
    }
  }

  let primary: CurrentPeriod['primary'] = 'sleep';
  if (last) {
    const { day } = last;
    // Morning ends at sunrise+3h, but never later than Asr (high-latitude winters).
    const morningEnd = Math.min(day.sunrise.getTime() + MORNING_AFTER_SUNRISE, day.asr.getTime());
    switch (last.name) {
      case 'fajr':
      case 'dhuhr':
        primary = t < morningEnd ? 'morning' : 'anytime';
        break;
      case 'asr':
      case 'maghrib':
        primary = 'evening';
        break;
      case 'isha':
        primary = 'sleep';
        break;
    }
  }

  return {
    primary,
    postPrayer: last !== null && t < last.time.getTime() + POST_PRAYER_WINDOW,
    // Without yesterday's times, before Fajr the most recent prayer was yesterday's Isha.
    lastPrayer: last?.name ?? 'isha',
    lastPrayerTime: last?.time ?? null,
    nextPrayer: next ? { name: next.name, time: next.time } : { name: 'fajr', time: tomorrow.fajr },
  };
}
