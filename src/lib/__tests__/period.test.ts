import { getCurrentPeriod } from '../period';
import type { PrayerTimesDay } from '../../types';

const day = (y: number, m: number, d: number): PrayerTimesDay => {
  const t = (h: number, min = 0) => new Date(y, m, d, h, min);
  return { date: t(12), fajr: t(5), sunrise: t(6, 30), dhuhr: t(12, 30), asr: t(16), maghrib: t(19), isha: t(20, 30) };
};
const today = day(2026, 5, 10);
const tomorrow = day(2026, 5, 11);
const at = (h: number, m = 0) => new Date(2026, 5, 10, h, m);

describe('getCurrentPeriod', () => {
  it('is morning from Fajr to sunrise+3h', () => {
    expect(getCurrentPeriod(at(5), today, tomorrow).primary).toBe('morning');
    expect(getCurrentPeriod(at(9, 29), today, tomorrow).primary).toBe('morning');
    expect(getCurrentPeriod(at(9, 30), today, tomorrow).primary).toBe('anytime');
  });
  it('is evening from Asr to Isha', () => {
    expect(getCurrentPeriod(at(15, 59), today, tomorrow).primary).toBe('anytime');
    expect(getCurrentPeriod(at(16), today, tomorrow).primary).toBe('evening');
    expect(getCurrentPeriod(at(20, 29), today, tomorrow).primary).toBe('evening');
  });
  it('is sleep from Isha through midnight to Fajr', () => {
    expect(getCurrentPeriod(at(20, 30), today, tomorrow).primary).toBe('sleep');
    expect(getCurrentPeriod(at(23, 59), today, tomorrow).primary).toBe('sleep');
    expect(getCurrentPeriod(at(2), today, tomorrow).primary).toBe('sleep');
    expect(getCurrentPeriod(at(4, 59), today, tomorrow).primary).toBe('sleep');
  });
  it('flags postPrayer within 30 minutes', () => {
    expect(getCurrentPeriod(at(12, 45), today, tomorrow)).toMatchObject({ postPrayer: true, lastPrayer: 'dhuhr' });
    const later = getCurrentPeriod(at(13, 0), today, tomorrow);
    expect(later.postPrayer).toBe(false);
    expect(later.lastPrayer).toBe('dhuhr');
  });
  it('before Fajr: lastPrayer is isha, no postPrayer, next is fajr', () => {
    const r = getCurrentPeriod(at(3), today, tomorrow);
    expect(r.lastPrayer).toBe('isha');
    expect(r.postPrayer).toBe(false);
    expect(r.nextPrayer.name).toBe('fajr');
  });
  it('nextPrayer after Isha is tomorrow Fajr', () => {
    const r = getCurrentPeriod(at(22), today, tomorrow);
    expect(r.nextPrayer).toEqual({ name: 'fajr', time: tomorrow.fajr });
    expect(r.lastPrayer).toBe('isha');
  });
  it('nextPrayer after Dhuhr is Asr', () => {
    expect(getCurrentPeriod(at(13), today, tomorrow).nextPrayer.name).toBe('asr');
  });
});
