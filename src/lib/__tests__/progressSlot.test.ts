import { getPrayerTimes } from '../prayerTimes';
import { progressSlot } from '../progressSlot';
import { defaultSettings } from '../settings';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn() },
}));

const settings = { ...defaultSettings, coords: { latitude: 30.04, longitude: 31.24 } };
const times = getPrayerTimes(new Date(2026, 5, 10, 12), settings.coords, settings);
const after = (d: Date, min = 1) => new Date(d.getTime() + min * 60000);

describe('progressSlot', () => {
  it('starts After Salah over at each prayer', () => {
    expect(progressSlot('post_prayer', settings, after(times.dhuhr))).not.toBe(
      progressSlot('post_prayer', settings, after(times.asr)),
    );
  });
  it('keeps Isha progress across midnight', () => {
    expect(progressSlot('post_prayer', settings, new Date(2026, 5, 11, 0, 30))).toBe(
      progressSlot('post_prayer', settings, after(times.isha)),
    );
  });
  it('is the local day for other categories and without a location', () => {
    expect(progressSlot('morning', settings, after(times.asr))).toBe('2026-06-10');
    expect(progressSlot('post_prayer', defaultSettings, after(times.asr))).toBe('2026-06-10');
  });
});
