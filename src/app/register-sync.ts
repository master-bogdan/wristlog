import { Notice, type Plugin } from 'obsidian';

import { GarminKeyError } from '#modules/garmin';
import type { SettingsStore } from '#modules/settings';
import { isSyncDue, type Sync } from '#modules/sync';

const CHECK_EVERY_MS = 5 * 60_000;

type RegisterSyncInput = { sync: Sync; settings: SettingsStore; readKey: () => string | null };

/** Adds the commands and the automatic sync, and tells the person when something goes wrong. */
export const registerSync = (
  plugin: Plugin,
  { sync, settings, readKey }: RegisterSyncInput,
): void => {
  let isBusy = false;
  let lastAttempt: number | null = null;
  /** Automatic sync pauses until this key is replaced. */
  let rejectedKey: string | null = null;
  let lastProblem = '';

  const runSync = async (key: string): Promise<string> => {
    lastAttempt = Date.now();

    try {
      // "sv-SE" writes the day where the person is now as YYYY-MM-DD.
      const today = new Date().toLocaleDateString('sv-SE');
      const failed = await sync.syncRecentDays(today);
      rejectedKey = null;

      return failed.length > 0 ? `Garmin data that could not be read: ${failed.join(', ')}.` : '';
    } catch (error) {
      if (error instanceof GarminKeyError) {
        rejectedKey = key;
        // A new key should be tried soon, not after the full interval.
        lastAttempt = null;
      }

      throw error;
    }
  };

  /** Runs one job at a time. The job returns a problem to show, or empty text. */
  const run = async (job: () => Promise<string>, success?: string): Promise<void> => {
    const isManual = success !== undefined;

    if (isBusy) {
      if (isManual) {
        new Notice('Wristlog is still working. Try again in a moment.');
      }

      return;
    }

    isBusy = true;
    const problem = await job().catch((error: unknown) =>
      error instanceof Error ? error.message : 'Something went wrong.',
    );
    isBusy = false;

    // An automatic sync shows the same problem once, not every few hours.
    const isNews = isManual || problem !== lastProblem;
    const message = problem ? `Wristlog: ${problem}` : (success ?? '');

    if (message && isNews) {
      new Notice(message);
    }

    lastProblem = problem;
  };

  const syncWhenDue = async (): Promise<void> => {
    const key = readKey();
    const { syncIntervalHours: intervalHours } = settings.current();
    const isDue = isSyncDue({ lastAttempt, intervalHours, now: Date.now() });
    const isPaused = key === rejectedKey;

    const canSync = isDue && !isPaused;

    if (key && canSync) {
      await run(() => runSync(key));
    }
  };

  plugin.addCommand({
    id: 'sync-now',
    name: 'Sync now',
    callback: async () => {
      const key = readKey();

      if (key) {
        await run(() => runSync(key), 'Your Garmin data is up to date.');
      } else {
        new Notice('Add your Garmin key in the Wristlog settings first.');
      }
    },
  });

  plugin.addCommand({
    id: 'rebuild-daily-files',
    name: 'Rebuild daily files from saved data',
    callback: () =>
      run(async () => {
        await sync.rebuildDailyFiles();

        return '';
      }, 'The daily files are rebuilt.'),
  });

  plugin.app.workspace.onLayoutReady(() => void syncWhenDue());
  plugin.registerInterval(window.setInterval(() => void syncWhenDue(), CHECK_EVERY_MS));
};
