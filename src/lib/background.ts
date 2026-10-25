import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { rescheduleAll } from './scheduler';

export const BACKGROUND_TASK = 'azkar-reschedule';

// Must be defined at module top level so it exists when the OS wakes the app.
TaskManager.defineTask(BACKGROUND_TASK, async () => {
  try {
    await rescheduleAll();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Periodically refresh the rolling notification window (minimumInterval is in minutes). */
export async function registerBackgroundTask(): Promise<void> {
  try {
    await BackgroundTask.registerTaskAsync(BACKGROUND_TASK, { minimumInterval: 12 * 60 });
  } catch {
    // Unsupported (e.g. Expo Go / simulator); the app also reschedules on launch.
  }
}
