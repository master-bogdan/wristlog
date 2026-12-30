import { addDays, type CalendarDay, type DayRange } from '#common';
import { activityIds, fetchDays, type GarminConnection, toDailyValues } from '#modules/garmin';
import type { DailyValues, MetricId } from '#modules/metrics';
import type { DailyValuesRepository, RawDataRepository } from '#modules/storage';

import {
  DAYS_PER_REQUEST,
  EARLIEST_DAY,
  EMPTY_DAYS_BEFORE_STOP,
  REFRESHED_DAYS,
} from '../constants/sync.constants.ts';
import { hasData, isComplete } from './day-status.service.ts';
import { saveOriginalFiles } from './original-files.service.ts';

export type SyncDependencies = {
  connect: () => Promise<GarminConnection>;
  metrics: () => readonly MetricId[];
  /** How many days to keep complete, counted back from today. Infinity means all of them. */
  daysBack: () => number;
  rawData: RawDataRepository;
  dailyValues: DailyValuesRepository;
};

type SyncInput = {
  today: CalendarDay;
  /** Stops the sync when the plugin is turned off. */
  signal: AbortSignal;
  /** Called before each request for older days, with the number of days already checked. */
  onProgress: (daysDone: number) => void;
};

export type Sync = {
  /**
   * Imports recent days again, then fills every missing day, newest first. Each part is saved
   * before the next one starts, so a later sync continues where this one stopped. Returns the
   * data that could not be read and why.
   */
  syncDays: (input: SyncInput) => Promise<string[]>;
  /** Builds every daily file again from the raw files, without contacting Garmin. */
  rebuildDailyFiles: () => Promise<void>;
};

export const createSync = ({
  connect,
  metrics,
  daysBack,
  rawData,
  dailyValues,
}: SyncDependencies): Sync => {
  const buildMonths = async (months: ReadonlySet<string>): Promise<void> => {
    const savedDays = await rawData.days();

    for (const month of months) {
      const values: Record<CalendarDay, DailyValues> = {};

      for (const day of savedDays.filter((saved) => saved.startsWith(month))) {
        const rawDay = await rawData.read(day);

        if (rawDay) {
          values[day] = toDailyValues(rawDay.responses, rawDay.metrics);
        }
      }

      await dailyValues.writeMonth(month, values);
    }
  };

  return {
    syncDays: async ({ today, signal, onProgress }) => {
      const { read, downloadActivity } = await connect();
      const problems = new Set<string>();

      const importDays = async (range: DayRange): Promise<void> => {
        const chosen = metrics();
        const days = await fetchDays({ read, metrics: chosen, range, today });

        if (chosen.includes('originalFiles')) {
          for (const [day, { responses, failed }] of days) {
            const ids = signal.aborted ? [] : activityIds(responses);
            failed.push(
              ...(await saveOriginalFiles({ downloadActivity, rawData, day, activityIds: ids })),
            );
          }
        }

        if (signal.aborted) {
          return;
        }

        for (const [day, { responses, failed }] of days) {
          const saved = await rawData.read(day);
          // Keeps what was imported earlier for a metric that is now off.
          await rawData.write({
            schemaVersion: 1,
            day,
            importedOn: today,
            metrics: [...new Set([...(saved?.metrics ?? []), ...chosen])],
            responses: { ...saved?.responses, ...responses },
            failed,
          });
          failed.forEach((problem) => problems.add(problem));
        }

        await buildMonths(new Set([...days.keys()].map((day) => day.slice(0, 7))));
      };

      await importDays({ from: addDays(today, 1 - REFRESHED_DAYS), to: today });

      let emptyDays = 0;

      for (let done = REFRESHED_DAYS; done < daysBack() && !signal.aborted; done += 1) {
        const day = addDays(today, -done);
        const isPastTheStart = emptyDays >= EMPTY_DAYS_BEFORE_STOP || day < EARLIEST_DAY;

        if (daysBack() === Infinity && isPastTheStart) {
          break;
        }

        let saved = await rawData.read(day);

        if (!saved || !isComplete({ saved, metrics: metrics(), today })) {
          onProgress(done);
          const oldest = Math.min(daysBack(), done + DAYS_PER_REQUEST) - 1;
          await importDays({ from: addDays(today, -oldest), to: day });
          saved = await rawData.read(day);
        }

        emptyDays = saved && hasData(saved) ? 0 : emptyDays + 1;
      }

      return [...problems];
    },
    rebuildDailyFiles: async () =>
      buildMonths(new Set((await rawData.days()).map((day) => day.slice(0, 7)))),
  };
};
