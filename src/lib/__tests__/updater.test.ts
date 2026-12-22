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
jest.mock('expo-notifications', () => ({ getPermissionsAsync: async () => ({ granted: false }) }), { virtual: true });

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
