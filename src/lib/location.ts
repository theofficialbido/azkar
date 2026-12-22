import * as Location from 'expo-location';
import { Platform } from 'react-native';
import type { Coords } from '../types';

export type LocationResult =
  | { status: 'ok'; coords: Coords }
  | { status: 'denied'; canAskAgain: boolean }
  | { status: 'error' };

const FIX_TIMEOUT_MS = 15000;
const GEOCODE_TIMEOUT_MS = 10000;

/** Android 13+ geocoder failures never reach JS, so a lookup can stay pending forever. */
function withTimeout<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Geocoding timed out')), GEOCODE_TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function labelFor(latitude: number, longitude: number): Promise<string | undefined> {
  try {
    const [place] = await withTimeout(Location.reverseGeocodeAsync({ latitude, longitude }));
    const city = place?.city ?? place?.subregion ?? place?.region ?? place?.name;
    const label = [city, place?.isoCountryCode].filter(Boolean).join(', ');
    return label || undefined;
  } catch {
    // Label is optional; ignore geocoding failures.
    return undefined;
  }
}

/** A fresh fix, or the last known position if none arrives in time (getCurrentPositionAsync has no timeout). */
async function currentPosition(): Promise<Location.LocationObject | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), FIX_TIMEOUT_MS);
  });
  try {
    const pos = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), timeout]);
    return pos ?? (await Location.getLastKnownPositionAsync());
  } finally {
    clearTimeout(timer);
  }
}

/** Ask for foreground permission and resolve the current position. */
export async function requestLocation(): Promise<LocationResult> {
  try {
    const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return { status: 'denied', canAskAgain };

    const pos = await currentPosition();
    if (!pos) return { status: 'error' };
    const { latitude, longitude } = pos.coords;
    const coords: Coords = { latitude, longitude };
    const label = await labelFor(latitude, longitude);
    if (label) coords.label = label;
    return { status: 'ok', coords };
  } catch {
    return { status: 'error' };
  }
}

/** Android's geocoder refuses to run without location permission (approximate is enough). */
export class LocationPermissionNeededError extends Error {}

/**
 * Manual fallback: resolve a typed city name (e.g. "Cairo, Egypt") to coordinates. Needs location
 * permission on Android. Returns null when nothing matches; throws when the lookup itself fails
 * (e.g. offline).
 */
export async function geocodeCity(query: string): Promise<Coords | null> {
  const q = query.trim();
  if (!q) return null;
  if (Platform.OS === 'android' && !(await Location.getForegroundPermissionsAsync()).granted) {
    throw new LocationPermissionNeededError();
  }
  const [hit] = await withTimeout(Location.geocodeAsync(q));
  if (!hit) return null;
  const { latitude, longitude } = hit;
  return { latitude, longitude, label: (await labelFor(latitude, longitude)) ?? q };
}
