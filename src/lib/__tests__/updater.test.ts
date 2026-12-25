import { maybeAutoCheck } from '../updater';

const mockStore = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockStore.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockStore.set(k, v),
  },
}));
jest.mock('react-native', () => ({ Platform: { OS: 'android' }, Linking: {} }));
jest.mock('expo-application', () => ({ nativeApplicationVersion: '1.0.0' }));
jest.mock('expo-constants', () => ({ expoConfig: {} }));
jest.mock('expo-file-system/legacy', () => ({}));
jest.mock('expo-intent-launcher', () => ({}));
const mockNotify = jest.fn();
let mockGranted = false;
jest.mock(
  'expo-notifications',
  () => ({
    getPermissionsAsync: async () => ({ granted: mockGranted }),
    scheduleNotificationAsync: (n: unknown) => mockNotify(n),
  }),
  { virtual: true },
);

const release = {
  tag_name: 'v9.0.0',
  assets: [
    {
      name: 'azkar.apk',
      browser_download_url: 'https://github.com/theofficialbido/azkar/releases/download/v9.0.0/azkar.apk',
      size: 1,
    },
  ],
};

beforeEach(() => mockStore.clear());

it('checks and notifies once when two automatic checks overlap', async () => {
  mockGranted = true;
  const fetchMock = jest.fn(async () => ({ ok: true, status: 200, json: async () => release }));
  globalThis.fetch = fetchMock as unknown as typeof fetch;

  await Promise.all([maybeAutoCheck(true, true), maybeAutoCheck(true, true)]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(mockNotify).toHaveBeenCalledTimes(1);
  mockGranted = false;
});

it('checks again on next open when a background check found an update', async () => {
  const fetchMock = jest.fn(async () => ({ ok: true, status: 200, json: async () => release }));
  globalThis.fetch = fetchMock as unknown as typeof fetch;

  await maybeAutoCheck(true, true);
  await maybeAutoCheck(true, true); // still throttled in the background
  expect(fetchMock).toHaveBeenCalledTimes(1);

  await maybeAutoCheck(true); // the app is opened: not throttled, so the prompt can show
  await maybeAutoCheck(true);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
