import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { geocodeCity, LocationPermissionNeededError, requestLocation } from '../location';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  geocodeAsync: jest.fn(),
  reverseGeocodeAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
}));

const mock = Location as jest.Mocked<typeof Location>;
const never = () => new Promise<never>(() => {});

beforeEach(() => {
  jest.useFakeTimers();
  jest.resetAllMocks();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('city search without location permission', () => {
  it('says permission is needed on Android instead of blaming the connection', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    mock.getForegroundPermissionsAsync.mockResolvedValue({ granted: false } as any);
    await expect(geocodeCity('Cairo')).rejects.toThrow(LocationPermissionNeededError);
    expect(mock.geocodeAsync).not.toHaveBeenCalled();
  });
});

describe('geocoder that never answers', () => {
  it('fails the city lookup instead of hanging', async () => {
    mock.geocodeAsync.mockImplementation(never);
    const result = expect(geocodeCity('Cairo')).rejects.toThrow('timed out');
    await jest.advanceTimersByTimeAsync(10000);
    await result;
  });

  it('keeps the GPS fix without a label', async () => {
    mock.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted', canAskAgain: true } as any);
    mock.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 30, longitude: 31 } } as any);
    mock.reverseGeocodeAsync.mockImplementation(never);
    const result = requestLocation();
    await jest.advanceTimersByTimeAsync(10000);
    await expect(result).resolves.toEqual({ status: 'ok', coords: { latitude: 30, longitude: 31 } });
  });
});
