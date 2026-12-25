import { Platform } from 'react-native';
import azkar from '../data/azkar.json';
import { categories } from '../data/categories';
import { dhikrPhrases, type DhikrPhrase } from '../data/dhikrPhrases';
import type { NotificationKind, PrayerName, PrayerTimesDay, Settings, Thikr } from '../types';
import { getPrayerTimes } from './prayerTimes';

// Native modules are required lazily so the pure schedule builder is importable
// (and testable) without them.
type NotificationsModule = typeof import('expo-notifications');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const getNotifications = (): NotificationsModule => require('expo-notifications');

export interface PlannedNotification {
  id: string;
  kind: NotificationKind | 'random';
  categoryId: string;
  date: Date;
  title: string;
  body: string;
  /** Custom sound base filename; the system default when absent. */
  sound?: string;
  /** Android channel carrying that sound. */
  channelId?: string;
}

const MAX_SCHEDULED = 60; // iOS allows 64 pending local notifications.
const MIN = 60 * 1000;
// Without exact alarms Android may deliver this late; cancelling sooner would lose the reminder.
const LATE_GRACE = 60 * MIN;
const PRAYERS: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const PRAYER_LABEL: Record<PrayerName, string> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
};

function snippetFor(categoryId: string): string {
  const first = (azkar as Thikr[]).find((t) => t.categoryId === categoryId);
  let text = first?.transliteration ?? '';
  if (text.length > 80) text = text.slice(0, 79).trimEnd() + '…';
  return text ? `${text} · Tap to read` : 'Tap to read';
}

function categoryTitle(id: string): string {
  const c = categories.find((x) => x.id === id);
  return c ? `${c.title} ${c.icon ?? ''}`.trim() : id;
}

/**
 * When to send the before-sleep reminder for a day: the chosen time (default Isha + 2h),
 * kept after Isha and at least 30 min before the next Fajr. In high-latitude summers Isha
 * can fall after midnight, so a fixed clock time or Isha + 2h could otherwise land after Fajr.
 */
export function sleepReminderAt(
  day: Date,
  times: PrayerTimesDay,
  nextTimes: PrayerTimesDay,
  sleepTime: string | null,
): Date {
  const isha = times.isha.getTime();
  let when = isha + 120 * MIN;
  const m = sleepTime?.match(/^(\d{1,2}):(\d{2})$/);
  if (m) {
    when = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Number(m[1]), Number(m[2]), 0).getTime();
    if (when < isha) when = isha + 15 * MIN;
  }
  const latest = nextTimes.fajr.getTime() - 30 * MIN;
  if (when > latest) when = Math.max(latest, isha);
  return new Date(when);
}

const RANDOM_START_HOUR = 9;
const RANDOM_END_HOUR = 21;
const RANDOM_PAD_MIN = 20;

/** mulberry32 seeded from the local date, so a day's random reminders are stable across reschedules. */
function rngForDay(day: Date): () => number {
  let h = 2166136261;
  for (const ch of `${day.getFullYear()}-${day.getMonth() + 1}-${day.getDate()}`) {
    h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The 3–5 random dhikr reminders for a day, between 9am and 9pm. The window is split into
 * equal slots with one reminder per slot (padded at the edges), so they never bunch up. Pure.
 */
export function randomDhikrFor(day: Date): { date: Date; phrase: DhikrPhrase }[] {
  const rng = rngForDay(day);
  const count = 3 + Math.floor(rng() * 3);
  const slot = ((RANDOM_END_HOUR - RANDOM_START_HOUR) * 60) / count;
  const out: { date: Date; phrase: DhikrPhrase }[] = [];
  let prev: DhikrPhrase | undefined;
  for (let i = 0; i < count; i++) {
    const minute = Math.round(i * slot + RANDOM_PAD_MIN + rng() * (slot - 2 * RANDOM_PAD_MIN));
    let phrase = dhikrPhrases[Math.floor(rng() * dhikrPhrases.length)];
    // Avoid the same phrase twice in a row.
    if (phrase === prev) phrase = dhikrPhrases[(dhikrPhrases.indexOf(phrase) + 1) % dhikrPhrases.length];
    prev = phrase;
    out.push({ date: new Date(day.getFullYear(), day.getMonth(), day.getDate(), RANDOM_START_HOUR, minute, 0), phrase });
  }
  return out;
}

const dhikrBody = (p: DhikrPhrase) => `${p.transliteration} — ${p.meaning}`;

/** Build the list of upcoming local notifications. Pure. */
export function buildSchedule(
  now: Date,
  settings: Settings,
  days = 7,
  timesFor?: (d: Date) => PrayerTimesDay,
): PlannedNotification[] {
  const out: PlannedNotification[] = [];
  // Skip Invalid Dates (adhan edge cases) as well as times already past.
  const isFuture = (date: Date) => Number.isFinite(date.getTime()) && date.getTime() > now.getTime();
  const dayAt = (i: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12, 0, 0);

  // Random reminders don't depend on prayer times, so they work before a location is set.
  if (settings.randomDhikr) {
    for (let i = 0; i < days; i++) {
      for (const { date, phrase } of randomDhikrFor(dayAt(i))) {
        if (!isFuture(date)) continue;
        out.push({
          id: `random-${phrase.id}-${date.getTime()}`,
          kind: 'random',
          categoryId: 'anytime',
          date,
          title: phrase.arabic,
          body: dhikrBody(phrase),
          sound: phrase.sound,
          channelId: phrase.channelId,
        });
      }
    }
  }

  const coords = settings.coords;
  if (!coords) return finish(out);
  const compute = timesFor ?? ((d: Date) => getPrayerTimes(d, coords, settings));
  const prefs = settings.notifications;

  const push = (kind: NotificationKind, date: Date, title: string, key: string) => {
    if (!isFuture(date)) return;
    out.push({
      id: `${kind}-${key}-${date.getTime()}`,
      kind,
      categoryId: kind,
      date,
      title,
      body: snippetFor(kind),
    });
  };

  // Start from yesterday: its Isha-anchored reminders (post-Isha, sleep) can fall after midnight.
  let times = compute(dayAt(-1));
  for (let i = -1; i < days; i++) {
    const day = dayAt(i);
    const nextTimes = compute(dayAt(i + 1));
    const at = (base: Date, offset: number) => new Date(base.getTime() + offset * MIN);

    if (prefs.morning.enabled) {
      push('morning', at(times.fajr, prefs.morning.offsetMinutes), categoryTitle('morning'), 'morning');
    }
    if (prefs.evening.enabled) {
      push('evening', at(times.asr, prefs.evening.offsetMinutes), categoryTitle('evening'), 'evening');
    }
    if (prefs.post_prayer.enabled) {
      for (const p of PRAYERS) {
        push(
          'post_prayer',
          at(times[p], prefs.post_prayer.offsetMinutes),
          `After ${PRAYER_LABEL[p]} Salah 🕌`,
          p,
        );
      }
    }
    if (prefs.sleep.enabled) {
      push('sleep', sleepReminderAt(day, times, nextTimes, settings.sleepTime), categoryTitle('sleep'), 'sleep');
    }
    times = nextTimes;
  }

  return finish(out);
}

function finish(out: PlannedNotification[]): PlannedNotification[] {
  out.sort((a, b) => a.date.getTime() - b.date.getTime());
  return out.slice(0, MAX_SCHEDULED);
}

export async function ensureNotificationPermission(): Promise<boolean> {
  const N = getNotifications();
  const current = await N.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const req = await N.requestPermissionsAsync();
  return req.granted;
}

/** Android 8+ plays a custom sound only through the channel, so each dhikr sound gets its own. */
async function ensureDhikrChannels(N: NotificationsModule): Promise<void> {
  if (Platform.OS !== 'android') return;
  for (const p of dhikrPhrases) {
    await N.setNotificationChannelAsync(p.channelId, {
      name: `Dhikr: ${p.transliteration}`,
      importance: N.AndroidImportance.HIGH,
      sound: p.sound,
    });
  }
}

// Serializes reschedules: launch, foreground and settings changes can overlap, and
// interleaved cancel/schedule runs would leave duplicate notifications.
let queue: Promise<unknown> = Promise.resolve();

/** Cancel everything and re-schedule from the current settings. Returns the number scheduled. */
export function rescheduleAll(settings?: Settings): Promise<number> {
  return enqueue(() => doReschedule(settings));
}

function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job);
  queue = run.catch(() => {});
  return run;
}

async function doReschedule(settings?: Settings): Promise<number> {
  const N = getNotifications();
  // Lazy require avoids a settings <-> scheduler import cycle.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const s: Settings = settings ?? (await require('./settings').loadSettings());
  const perm = await N.getPermissionsAsync();
  // Cancel only our reminders, so a pending test notification survives a reschedule.
  const pending = await N.getAllScheduledNotificationsAsync();
  const now = Date.now();
  for (const r of pending) {
    // Our identifiers end in the due time. An overdue one still pending has yet to be delivered.
    const due = Number(r.identifier.split('-').pop());
    // Kept only while these settings still ask for it, so one just turned off stays off.
    const late =
      due <= now &&
      now - due < LATE_GRACE &&
      buildSchedule(new Date(due - 1), s).some((p) => p.id === r.identifier);
    if (!r.content.data?.test && !late) await N.cancelScheduledNotificationAsync(r.identifier);
  }
  if (!perm.granted) return 0;

  const plan = buildSchedule(new Date(), s);
  // Without the channels, Android would drop the custom-sound reminders.
  if (plan.some((p) => p.channelId)) await ensureDhikrChannels(N).catch(() => {});
  let scheduled = 0;
  for (const p of plan) {
    try {
      // A stable identifier makes an overlapping reschedule replace rather than duplicate.
      await N.scheduleNotificationAsync({
        identifier: p.id,
        content: {
          title: p.title,
          body: p.body,
          sound: p.sound ?? true,
          data: { categoryId: p.categoryId, random: p.kind === 'random' },
        },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: p.date, channelId: p.channelId },
      });
      scheduled++;
    } catch {
      // One bad item must not leave the rest of the week unscheduled.
    }
  }
  return scheduled;
}

export function scheduleTestNotification(categoryId: string, seconds = 10): Promise<void> {
  // Queued so it can't interleave with a reschedule that is cancelling notifications.
  return enqueue(() => doScheduleTest(categoryId, seconds));
}

async function doScheduleTest(categoryId: string, seconds: number): Promise<void> {
  const N = getNotifications();
  await N.scheduleNotificationAsync({
    content: {
      title: categoryTitle(categoryId),
      body: snippetFor(categoryId),
      sound: true,
      data: { categoryId, test: true },
    },
    trigger: { type: N.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds },
  });
}

/** Preview a random dhikr reminder with its custom sound. */
export function scheduleTestDhikr(seconds = 5): Promise<void> {
  return enqueue(async () => {
    const N = getNotifications();
    await ensureDhikrChannels(N);
    const phrase = dhikrPhrases[Math.floor(Math.random() * dhikrPhrases.length)];
    await N.scheduleNotificationAsync({
      content: {
        title: phrase.arabic,
        body: dhikrBody(phrase),
        sound: phrase.sound,
        data: { categoryId: 'anytime', random: true, test: true },
      },
      trigger: { type: N.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: phrase.channelId },
    });
  });
}

export function configureNotificationHandler(): void {
  getNotifications().setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}
