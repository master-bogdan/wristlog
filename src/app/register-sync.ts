import { Notice, type Plugin } from 'obsidian';

import { type Problem, showProblem } from '#infra';
import { GarminKeyError, GarminLimitError } from '#modules/garmin';
import type { SettingsStore } from '#modules/settings';
import { isSyncDue, type Progress, type Sync } from '#modules/sync';

const CHECK_EVERY_MS = 5 * 60_000;
/** Used when Garmin doesn't say how long to wait. */
const WAIT_AFTER_LIMIT_MS = 60 * 60_000;

type RegisterSyncInput = {
  sync: Sync;
  settings: SettingsStore;
  readKey: () => string | null;
  /** Called after every job, because files may have changed even when it failed. */
  onFinished: () => void;
};

/**
 * Adds the commands and the automatic sync, and tells the person when something goes wrong.
 * Returns the function behind "Sync now".
 */
export const registerSync = (
  plugin: Plugin,
  { sync, settings, readKey, onFinished }: RegisterSyncInput,
): (() => Promise<void>) => {
  const unload = new AbortController();
  let isBusy = false;
  let lastAttempt: number | null = null;
  let resumeAt: number | null = null;
  /** Automatic sync pauses until this key is replaced. */
  let rejectedKey: string | null = null;
  let lastProblem: string | undefined;
  let progress: Notice | null = null;

  const onProgress = ({ stage, daysDone }: Progress): void => {
    const { howFarBack } = settings.current();
    const total = howFarBack === 'everything' ? '' : ` of ${howFarBack}`;
    const what = stage === 'details' ? 'Importing details' : 'Importing';
    const message = `${what} from Garmin: ${daysDone}${total} days`;
    // A duration of 0 keeps the message open until the import ends.
    progress = progress?.setMessage(message) ?? new Notice(message, 0);
  };

  const runSync = async (key: string): Promise<Problem | null> => {
    lastAttempt = Date.now();
    resumeAt = null;

    try {
      // "sv-SE" writes the day where the person is now as YYYY-MM-DD.
      const today = new Date().toLocaleDateString('sv-SE');
      const failed = await sync.syncDays({ today, signal: unload.signal, onProgress });
      rejectedKey = null;

      return failed.length > 0
        ? { title: 'Wristlog could not read everything', text: `Missing: ${failed.join(', ')}.` }
        : null;
    } catch (error) {
      if (error instanceof GarminKeyError) {
        rejectedKey = key;
        // A new key should be tried soon, not after the full interval.
        lastAttempt = null;

        return { title: 'Wristlog sync failed', text: error.message, needsAction: true };
      }

      if (error instanceof GarminLimitError) {
        resumeAt = Date.now() + (error.waitMs ?? WAIT_AFTER_LIMIT_MS);
        const time = new Date(resumeAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });

        return {
          title: 'Wristlog sync paused',
          text: `${error.message} Everything so far is saved. Wristlog continues at about ${time}.`,
        };
      }

      throw error;
    } finally {
      progress?.hide();
      progress = null;
    }
  };

  /** Runs one job at a time. The job returns a problem to show, or null. */
  const run = async (job: () => Promise<Problem | null>, success?: string): Promise<void> => {
    const isManual = success !== undefined;

    if (isBusy) {
      if (isManual) {
        new Notice('Wristlog is still working. Try again in a moment.');
      }

      return;
    }

    isBusy = true;
    const problem = await job().catch((error: unknown) => ({
      title: 'Wristlog could not finish',
      text: error instanceof Error ? error.message : 'Something went wrong.',
    }));
    isBusy = false;
    onFinished();

    // An automatic sync shows the same problem once, not every few hours.
    const isNews = isManual || problem?.text !== lastProblem;

    if (problem && isNews) {
      showProblem(problem);
    } else if (!problem && success) {
      new Notice(success);
    }

    lastProblem = problem?.text;
  };

  const syncWhenDue = async (): Promise<void> => {
    const key = readKey();
    const { syncIntervalHours: intervalHours, isStarted } = settings.current();
    const isDue = isSyncDue({ lastAttempt, intervalHours, resumeAt, now: Date.now() });
    const isPaused = !isStarted || key === rejectedKey;

    const canSync = isDue && !isPaused;

    if (key && canSync) {
      await run(() => runSync(key));
    }
  };

  const syncNow = async (): Promise<void> => {
    const key = readKey();

    if (!key) {
      new Notice('Add your Garmin key in the Wristlog settings first.');
    } else if (settings.current().isStarted) {
      await run(() => runSync(key), 'Your Garmin data is up to date.');
    } else {
      new Notice('Press "Start import" in the Wristlog settings first.');
    }
  };

  plugin.addCommand({ id: 'sync-now', name: 'Sync now', callback: syncNow });

  plugin.addCommand({
    id: 'rebuild-daily-files',
    name: 'Rebuild daily files from saved data',
    callback: () =>
      run(async () => {
        await sync.rebuildDailyFiles();

        return null;
      }, 'The daily files are rebuilt.'),
  });

  plugin.register(() => unload.abort());
  plugin.app.workspace.onLayoutReady(() => void syncWhenDue());
  plugin.registerInterval(window.setInterval(() => void syncWhenDue(), CHECK_EVERY_MS));

  return syncNow;
};
