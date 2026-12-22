import { rescheduleAll } from '../scheduler';
import { defaultSettings } from '../settings';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn() },
}));

const mockCancel = jest.fn();
let mockPending: { identifier: string; content: { data: Record<string, unknown> } }[] = [];

jest.mock(
  'expo-notifications',
  () => ({
    getPermissionsAsync: async () => ({ granted: true }),
    getAllScheduledNotificationsAsync: async () => mockPending,
    cancelScheduledNotificationAsync: (id: string) => mockCancel(id),
    scheduleNotificationAsync: jest.fn(),
    SchedulableTriggerInputTypes: { DATE: 'date' },
  }),
  { virtual: true },
);

it('leaves a late, still undelivered reminder pending', async () => {
  const entry = (minutes: number) => ({
    identifier: `evening-evening-${Date.now() + minutes * 60000}`,
    content: { data: {} },
  });
  mockPending = [entry(-5), entry(-120), entry(30)];
  await rescheduleAll({ ...defaultSettings, randomDhikr: false });
  expect(mockCancel.mock.calls.map(([id]) => id)).toEqual([mockPending[1].identifier, mockPending[2].identifier]);
});
