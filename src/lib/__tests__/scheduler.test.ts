import { buildSchedule, randomDhikrFor } from '../scheduler';
import { defaultSettings } from '../settings';
import type { PrayerTimesDay, Settings } from '../../types';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn() },
}));
jest.mock('expo-notifications', () => ({}), { virtual: true });
jest.mock('adhan', () => ({}), { virtual: true });

const timesFor = (d: Date): PrayerTimesDay => {
  const t = (h: number, m = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m);
  return { date: d, fajr: t(5), sunrise: t(6, 30), dhuhr: t(12, 30), asr: t(16), maghrib: t(19), isha: t(20, 30) };
};
const now = new Date(2026, 5, 10, 10, 0);
const base: Settings = { ...defaultSettings, coords: { latitude: 51.5, longitude: -0.1 }, randomDhikr: false };
const all = (): Settings => ({
  ...base,
  notifications: {
    morning: { enabled: true, offsetMinutes: 15 },
    evening: { enabled: true, offsetMinutes: 15 },
    post_prayer: { enabled: true, offsetMinutes: 5 },
    sleep: { enabled: true, offsetMinutes: 0 },
  },
});

describe('buildSchedule', () => {
  it('returns [] without coords or random dhikr', () => {
    expect(buildSchedule(now, { ...defaultSettings, randomDhikr: false }, 7, timesFor)).toEqual([]);
  });
  it('caps at 60, sorted, all in the future', () => {
    const plan = buildSchedule(now, all(), 14, timesFor);
    expect(plan.length).toBe(60);
    for (let i = 0; i < plan.length; i++) {
      expect(plan[i].date.getTime()).toBeGreaterThan(now.getTime());
      if (i) expect(plan[i].date.getTime()).toBeGreaterThanOrEqual(plan[i - 1].date.getTime());
    }
  });
  it('excludes disabled kinds', () => {
    const plan = buildSchedule(now, base, 7, timesFor); // post_prayer disabled by default
    expect(plan.some((p) => p.kind === 'post_prayer')).toBe(false);
    const s = all();
    s.notifications.morning.enabled = false;
    expect(buildSchedule(now, s, 7, timesFor).some((p) => p.kind === 'morning')).toBe(false);
  });
  it('applies offsets and titles', () => {
    const plan = buildSchedule(now, all(), 2, timesFor);
    const morning = plan.find((p) => p.kind === 'morning')!;
    expect(morning.date).toEqual(new Date(2026, 5, 11, 5, 15));
    expect(morning.title).toContain('Morning Azkar');
    expect(morning.body).toContain('Tap to read');
    expect(plan.some((p) => p.title.startsWith('After Dhuhr Salah'))).toBe(true);
  });
  it('defaults sleep to isha+2h and honours sleepTime', () => {
    const def = buildSchedule(now, all(), 1, timesFor).find((p) => p.kind === 'sleep')!;
    expect(def.date).toEqual(new Date(2026, 5, 10, 22, 30));
    const s = { ...all(), sleepTime: '23:15' };
    const custom = buildSchedule(now, s, 1, timesFor).find((p) => p.kind === 'sleep')!;
    expect(custom.date).toEqual(new Date(2026, 5, 10, 23, 15));
  });
  it("keeps yesterday's after-midnight sleep reminder", () => {
    const lateIsha = (d: Date): PrayerTimesDay => ({ ...timesFor(d), isha: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 30) });
    const afterMidnight = new Date(2026, 5, 11, 0, 10);
    const plan = buildSchedule(afterMidnight, all(), 7, lateIsha);
    expect(plan.some((p) => p.kind === 'sleep' && p.date.getTime() === new Date(2026, 5, 11, 1, 30).getTime())).toBe(true);
    expect(new Set(plan.map((p) => p.id)).size).toBe(plan.length);
  });
});

describe('random dhikr', () => {
  it('gives 3–5 spaced reminders between 9am and 9pm, stable per day', () => {
    for (let i = 0; i < 60; i++) {
      const day = new Date(2026, 0, 1 + i, 12);
      const items = randomDhikrFor(day);
      expect(items.length).toBeGreaterThanOrEqual(3);
      expect(items.length).toBeLessThanOrEqual(5);
      items.forEach(({ date, phrase }, j) => {
        expect(date.getDate()).toBe(day.getDate());
        expect(date.getHours() * 60 + date.getMinutes()).toBeGreaterThanOrEqual(9 * 60);
        expect(date.getHours() * 60 + date.getMinutes()).toBeLessThanOrEqual(21 * 60);
        if (j) {
          expect(date.getTime() - items[j - 1].date.getTime()).toBeGreaterThanOrEqual(40 * 60 * 1000);
          expect(phrase.id).not.toBe(items[j - 1].phrase.id);
        }
      });
      expect(randomDhikrFor(new Date(2026, 0, 1 + i, 8))).toEqual(items);
    }
  });
  it('schedules random reminders without coords, with sound and channel', () => {
    const plan = buildSchedule(now, defaultSettings, 3, timesFor);
    expect(plan.length).toBeGreaterThan(0);
    for (const p of plan) {
      expect(p.kind).toBe('random');
      expect(p.date.getTime()).toBeGreaterThan(now.getTime());
      expect(p.sound).toMatch(/\.wav$/);
      expect(p.channelId).toMatch(/^dhikr-/);
      expect(p.categoryId).toBe('anytime');
    }
  });
  it('mixes with prayer reminders when enabled and is off when disabled', () => {
    const mixed = buildSchedule(now, { ...all(), randomDhikr: true }, 2, timesFor);
    expect(mixed.some((p) => p.kind === 'random')).toBe(true);
    expect(mixed.some((p) => p.kind === 'morning')).toBe(true);
    expect(buildSchedule(now, all(), 7, timesFor).some((p) => p.kind === 'random')).toBe(false);
  });
});
