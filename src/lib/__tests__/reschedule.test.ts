import { buildSchedule, rescheduleAll } from '../scheduler';
import { defaultSettings } from '../settings';
import type { Settings } from '../../types';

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

const settings: Settings = { ...defaultSettings, coords: { latitude: 51.5, longitude: -0.1 }, randomDhikr: false };
const planned = buildSchedule(new Date(2026, 5, 10, 10, 0), settings);
const [first, second] = planned; // the first is that day's evening reminder

/** Reschedules with both reminders pending, this long after the first was due. Returns the cancelled ids. */
async function cancelledAfter(minutes: number, s: Settings): Promise<string[]> {
  jest.spyOn(Date, 'now').mockReturnValue(first.date.getTime() + minutes * 60000);
  mockCancel.mockClear();
  mockPending = [first, second].map((p) => ({ identifier: p.id, content: { data: {} } }));
  await rescheduleAll(s);
  return mockCancel.mock.calls.map(([id]) => id);
}

afterEach(() => jest.restoreAllMocks());

it('leaves a late, still undelivered reminder pending', async () => {
  expect(await cancelledAfter(5, settings)).toEqual([second.id]);
});

it('gives up on a reminder that is more than an hour late', async () => {
  expect(await cancelledAfter(120, settings)).toEqual([first.id, second.id]);
});

it('cancels a late reminder whose kind was just turned off', async () => {
  const off = { ...settings, notifications: { ...settings.notifications, [first.kind]: { enabled: false, offsetMinutes: 15 } } };
  expect(await cancelledAfter(5, off)).toEqual([first.id, second.id]);
});
