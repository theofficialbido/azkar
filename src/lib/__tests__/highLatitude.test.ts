import { getCurrentPeriod } from '../period';
import { getPrayerTimes } from '../prayerTimes';
import { buildSchedule, sleepReminderAt } from '../scheduler';
import { defaultSettings } from '../settings';
import type { PrayerName, Settings } from '../../types';

jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(), setItem: jest.fn() }));

// Real adhan, no mocks: these are the cases that broke before.
const LONDON = { latitude: 51.5074, longitude: -0.1278 };
const TROMSO = { latitude: 69.6492, longitude: 18.9553 };
const PRAYERS: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const MIN = 60 * 1000;
const noon = (m: number, d: number) => new Date(2026, m, d, 12);

describe('polar latitudes', () => {
  it.each([
    ['midsummer', noon(5, 21)],
    ['midwinter', noon(11, 21)],
  ])('Tromsø %s produces valid times', (_, date) => {
    const t = getPrayerTimes(date, TROMSO, defaultSettings);
    for (const p of [...PRAYERS, 'sunrise'] as const) expect(Number.isFinite(t[p].getTime())).toBe(true);
  });

  it('Tromsø midsummer schedules only valid dates', () => {
    const s: Settings = { ...defaultSettings, coords: TROMSO, notifications: { ...defaultSettings.notifications, post_prayer: { enabled: true, offsetMinutes: 5 } } };
    const plan = buildSchedule(new Date(2026, 5, 20, 12), s);
    expect(plan.length).toBeGreaterThan(0);
    for (const p of plan) expect(Number.isFinite(p.date.getTime())).toBe(true);
  });
});

describe('Isha after midnight (London, June, ISNA)', () => {
  const opts = { calcMethod: 'NorthAmerica' as const, madhab: 'shafi' as const };
  const d1 = getPrayerTimes(noon(5, 21), LONDON, opts);
  const d2 = getPrayerTimes(noon(5, 22), LONDON, opts);
  const d3 = getPrayerTimes(noon(5, 23), LONDON, opts);

  it('is still evening, with Isha next, shortly before a late Isha', () => {
    const r = getCurrentPeriod(new Date(d1.isha.getTime() - 20 * MIN), d2, d3, d1);
    expect(r.primary).toBe('evening');
    expect(r.nextPrayer).toEqual({ name: 'isha', time: d1.isha });
  });

  it('shows the post-Isha card and sleep right after a late Isha', () => {
    const r = getCurrentPeriod(new Date(d1.isha.getTime() + 10 * MIN), d2, d3, d1);
    expect(r).toMatchObject({ primary: 'sleep', postPrayer: true, lastPrayer: 'isha' });
  });

  it('keeps the sleep reminder after Isha and before the next Fajr', () => {
    for (const sleepTime of [null, '21:00', '23:00']) {
      const at = sleepReminderAt(noon(5, 21), d1, d2, sleepTime).getTime();
      expect(at).toBeGreaterThanOrEqual(d1.isha.getTime());
      expect(at).toBeLessThanOrEqual(Math.max(d2.fajr.getTime() - 30 * MIN, d1.isha.getTime()));
    }
  });
});

describe('weekly schedule size', () => {
  it('fits all 7 days with every prayer reminder enabled', () => {
    const s: Settings = {
      ...defaultSettings,
      coords: LONDON,
      randomDhikr: false,
      notifications: {
        morning: { enabled: true, offsetMinutes: 15 },
        evening: { enabled: true, offsetMinutes: 15 },
        post_prayer: { enabled: true, offsetMinutes: 5 },
        sleep: { enabled: true, offsetMinutes: 0 },
      },
    };
    const now = new Date(2026, 2, 1, 0, 1);
    const plan = buildSchedule(now, s);
    expect(plan).toHaveLength(7 * 8);
    expect(plan.length).toBeLessThan(64);
  });
});
