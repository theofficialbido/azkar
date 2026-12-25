import { defaultSettings, loadSettings, MAX_OFFSET } from '../settings';

const mockGet = jest.fn();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: () => mockGet(), setItem: jest.fn() },
}));

const stored = (value: unknown) => mockGet.mockResolvedValue(JSON.stringify(value));

it('falls back to the defaults for unreadable settings', async () => {
  mockGet.mockResolvedValue('{not json');
  expect(await loadSettings()).toEqual(defaultSettings);
});

it('keeps reminder offsets within what the app offers', async () => {
  stored({ notifications: { morning: { offsetMinutes: 100000 }, evening: { offsetMinutes: -30 } } });
  const { notifications } = await loadSettings();
  expect(notifications.morning.offsetMinutes).toBe(MAX_OFFSET);
  expect(notifications.evening.offsetMinutes).toBe(0);
});

it('drops a location label that is not text', async () => {
  stored({ coords: { latitude: 30, longitude: 31, label: { city: 'x' } } });
  expect((await loadSettings()).coords).toEqual({ latitude: 30, longitude: 31 });
});
