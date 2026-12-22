import * as Location from 'expo-location';
import { geocodeCity, requestLocation } from '../location';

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
afterEach(() => jest.useRealTimers());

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
