import { CalculationMethod, Coordinates, Madhab, PolarCircleResolution, PrayerTimes } from 'adhan';
import type { CalcMethod, Coords, PrayerTimesDay, Settings } from '../types';

export const CALC_METHODS: { value: CalcMethod; label: string }[] = [
  { value: 'MuslimWorldLeague', label: 'Muslim World League' },
  { value: 'NorthAmerica', label: 'ISNA (North America)' },
  { value: 'UmmAlQura', label: 'Umm al-Qura (Makkah)' },
  { value: 'Egyptian', label: 'Egyptian General Authority' },
  { value: 'Karachi', label: 'Karachi (Univ. of Islamic Sciences)' },
  { value: 'Dubai', label: 'Dubai' },
  { value: 'Kuwait', label: 'Kuwait' },
  { value: 'Qatar', label: 'Qatar' },
  { value: 'Singapore', label: 'Singapore' },
  { value: 'Turkey', label: 'Turkey (Diyanet)' },
  { value: 'Tehran', label: 'Tehran (Univ. of Tehran)' },
  { value: 'MoonsightingCommittee', label: 'Moonsighting Committee' },
];

/** Compute the five prayer times (plus sunrise) for a date and location, fully offline. */
export function getPrayerTimes(
  date: Date,
  coords: Coords,
  opts: Pick<Settings, 'calcMethod' | 'madhab'>,
): PrayerTimesDay {
  const params = CalculationMethod[opts.calcMethod]();
  params.madhab = opts.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  // Above the Arctic Circle there may be no sunrise/sunset; borrow times from the nearest
  // latitude that has them instead of returning Invalid Date.
  params.polarCircleResolution = PolarCircleResolution.AqrabBalad;
  const pt = new PrayerTimes(new Coordinates(coords.latitude, coords.longitude), date, params);
  return {
    date,
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    maghrib: pt.maghrib,
    isha: pt.isha,
  };
}
