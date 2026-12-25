import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { useSyncExternalStore } from 'react';
import { Linking, Platform } from 'react-native';
import {
  CHECK_INTERVAL_MS,
  cleanVersion,
  isCheckDue,
  isNewer,
  parseRelease,
  type ReleaseInfo,
} from './updateLogic';

export type { ReleaseInfo } from './updateLogic';

const STATE_KEY = 'azkar.updates';
const TIMEOUT_MS = 15000;

/** Updates are offered on Android only (the APK is installed through the system installer). */
export const updatesSupported = Platform.OS === 'android';

export const updateRepo: string =
  (Constants.expoConfig?.extra as { updateRepo?: string } | undefined)?.updateRepo ?? 'theofficialbido/azkar';

export const currentVersion: string = cleanVersion(
  Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0',
);

interface UpdateState {
  lastChecked: number | null;
  skippedVersion: string | null;
  notifiedVersion: string | null;
  /** A background check found an update and the prompt has not been shown yet. */
  promptPending: boolean;
}

const emptyState: UpdateState = {
  lastChecked: null,
  skippedVersion: null,
  notifiedVersion: null,
  promptPending: false,
};

async function loadState(): Promise<UpdateState> {
  try {
    const raw = await AsyncStorage.getItem(STATE_KEY);
    const s = raw ? JSON.parse(raw) : {};
    return {
      lastChecked: typeof s.lastChecked === 'number' ? s.lastChecked : null,
      skippedVersion: typeof s.skippedVersion === 'string' ? s.skippedVersion : null,
      notifiedVersion: typeof s.notifiedVersion === 'string' ? s.notifiedVersion : null,
      promptPending: s.promptPending === true,
    };
  } catch {
    return { ...emptyState };
  }
}

async function patchState(patch: Partial<UpdateState>): Promise<UpdateState> {
  const next = { ...(await loadState()), ...patch };
  await AsyncStorage.setItem(STATE_KEY, JSON.stringify(next)).catch(() => {});
  return next;
}

export async function getLastChecked(): Promise<number | null> {
  return (await loadState()).lastChecked;
}

// In-memory UI state shared by the prompt and the settings screen.
interface UiState {
  available: ReleaseInfo | null;
  /** The prompt is shown while true. */
  prompt: boolean;
}
let ui: UiState = { available: null, prompt: false };
const subs = new Set<() => void>();
function setUi(patch: Partial<UiState>) {
  ui = { ...ui, ...patch };
  subs.forEach((fn) => fn());
}

function subscribeUi(onChange: () => void) {
  subs.add(onChange);
  return () => {
    subs.delete(onChange);
  };
}

const uiSnapshot = () => ui;

export function useUpdateUi(): UiState {
  return useSyncExternalStore(subscribeUi, uiSnapshot, uiSnapshot);
}

export const openPrompt = () => setUi({ prompt: true });
export const closePrompt = () => setUi({ prompt: false });

export async function skipVersion(version: string): Promise<void> {
  await patchState({ skippedVersion: version });
  setUi({ available: null, prompt: false });
}

export type CheckResult =
  | { status: 'available'; release: ReleaseInfo }
  | { status: 'up-to-date' }
  | { status: 'skipped'; release: ReleaseInfo }
  | { status: 'error'; message: string };

async function fetchLatest(): Promise<ReleaseInfo | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`https://api.github.com/repos/${updateRepo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Azkar-app' },
      signal: ctrl.signal,
    });
    // No published release yet.
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
    return parseRelease(await res.json(), updateRepo);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Query GitHub for the latest release. `manual` ignores a skipped version and, when a
 * newer one exists, opens the prompt. Records the check time on success.
 */
export async function checkForUpdate(manual: boolean): Promise<CheckResult> {
  if (!updatesSupported) return { status: 'up-to-date' };
  try {
    const release = await fetchLatest();
    const state = await patchState({ lastChecked: Date.now(), promptPending: false });
    if (!release || !isNewer(release.version, currentVersion)) {
      setUi({ available: null, prompt: false });
      return { status: 'up-to-date' };
    }
    if (!manual && state.skippedVersion === release.version) {
      return { status: 'skipped', release };
    }
    setUi({ available: release, prompt: true });
    return { status: 'available', release };
  } catch (e) {
    const aborted = e instanceof Error && e.name === 'AbortError';
    return {
      status: 'error',
      message: aborted ? 'The update check timed out.' : 'Could not check for updates. Check your connection.',
    };
  }
}

// Launch, foreground and the background task can ask at the same time. One at a time, the later
// calls see the recorded check and notification instead of repeating them.
let autoChecks: Promise<void> = Promise.resolve();

/**
 * Automatic check: at most once per 24 h, when the user has not turned it off.
 * Notifies once per version. Never throws.
 */
export function maybeAutoCheck(enabled: boolean, background = false): Promise<void> {
  autoChecks = autoChecks.then(() => runAutoCheck(enabled, background));
  return autoChecks;
}

async function runAutoCheck(enabled: boolean, background: boolean): Promise<void> {
  if (!updatesSupported || !enabled) return;
  try {
    const state = await loadState();
    const showPending = state.promptPending && !background;
    if (!showPending && !isCheckDue(state.lastChecked, Date.now())) return;
    const result = await checkForUpdate(false);
    if (result.status !== 'available') return;
    // In the background the prompt cannot be shown; it opens next time the app does.
    if (background) {
      setUi({ prompt: false });
      await patchState({ promptPending: true });
    }
    const after = await loadState();
    if (after.notifiedVersion === result.release.version) return;
    await notifyUpdate(result.release);
    await patchState({ notifiedVersion: result.release.version });
  } catch {
    // Silent by design.
  }
}

async function notifyUpdate(release: ReleaseInfo): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy, so tests load without the native module
  const N = require('expo-notifications') as typeof import('expo-notifications');
  const perm = await N.getPermissionsAsync();
  if (!perm.granted) return;
  await N.scheduleNotificationAsync({
    content: {
      title: 'Azkar update available',
      body: `Version ${release.version} is ready to install.`,
      data: { updateVersion: release.version },
    },
    trigger: null,
  });
}

export { CHECK_INTERVAL_MS };

export interface InstallProgress {
  /** 0..1 */
  fraction: number;
}

export class UpdateError extends Error {}

/**
 * Download the APK to the cache directory, verify its size and hand it to the system
 * installer. Android itself refuses an update signed by a different key.
 */
export async function downloadAndInstall(
  release: ReleaseInfo,
  onProgress: (p: InstallProgress) => void,
): Promise<void> {
  if (Platform.OS !== 'android') throw new UpdateError('Updates are only supported on Android.');
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new UpdateError('No storage available for the download.');
  const path = `${dir}azkar-update-${release.version}.apk`;
  await FileSystem.deleteAsync(path, { idempotent: true }).catch(() => {});

  const task = FileSystem.createDownloadResumable(release.apkUrl, path, {}, (d) => {
    const total = d.totalBytesExpectedToWrite > 0 ? d.totalBytesExpectedToWrite : release.apkSize;
    onProgress({ fraction: Math.min(1, d.totalBytesWritten / total) });
  });
  let result: FileSystem.FileSystemDownloadResult | undefined;
  try {
    result = await task.downloadAsync();
  } catch {
    throw new UpdateError('The download failed. Check your connection and try again.');
  }
  if (!result || result.status !== 200) {
    await FileSystem.deleteAsync(path, { idempotent: true }).catch(() => {});
    throw new UpdateError('The download failed. Please try again later.');
  }
  const info = await FileSystem.getInfoAsync(path);
  if (!info.exists || info.size !== release.apkSize) {
    await FileSystem.deleteAsync(path, { idempotent: true }).catch(() => {});
    throw new UpdateError('The downloaded file is incomplete. Please try again.');
  }
  onProgress({ fraction: 1 });
  const contentUri = await FileSystem.getContentUriAsync(path);
  // Android shows its own "allow from this source" prompt on first use.
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
    type: 'application/vnd.android.package-archive',
  });
}

export function openReleasePage(release?: ReleaseInfo | null): Promise<unknown> {
  return Linking.openURL(release?.pageUrl ?? `https://github.com/${updateRepo}/releases/latest`).catch(() => {});
}
