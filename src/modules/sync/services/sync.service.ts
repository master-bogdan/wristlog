import { addDays, type CalendarDay, type DayRange, daysIn } from '#common';
import {
  activityIds,
  createDaysReader,
  createDetailsReader,
  type GarminConnection,
  DETAIL_METRICS,
  isDetailProblem,
  toDailyValues,
  withoutPeople,
} from '#modules/garmin';
import type { DailyValues, MetricId } from '#modules/metrics';
import type { DailyValuesRepository, RawDataRepository, RawDay } from '#modules/storage';

import {
  DAYS_PER_PART,
  EARLIEST_DAY,
  EMPTY_DAYS_BEFORE_STOP,
  REFRESHED_DAYS,
} from '../constants/sync.constants.ts';
import { hasData, isComplete, type Stage } from './day-status.service.ts';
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
  /** Called before older days are read. */
  onProgress: (progress: Progress) => void;
};

export type Progress = {
  stage: Stage;
  /** The number of days that are already done, counted back from today. */
  daysDone: number;
};

export type Sync = {
  /**
   * Imports recent days again, then fills every missing day, newest first, and after that the
   * missing details. Each part is saved before the next one starts, so a later sync continues
   * where this one stopped. Returns the data that could not be read and why.
   */
  syncDays: (input: SyncInput) => Promise<string[]>;
  /**
   * Builds every daily file again from the raw files, without contacting Garmin. Also removes
   * people from raw files that an older version saved.
   */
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
      const readDays = createDaysReader(read);
      const readDetails = createDetailsReader(read, today);
      const problems = new Set<string>();
      const changedMonths = new Set<string>();
      const firstRecentDay = addDays(today, 1 - REFRESHED_DAYS);

      const buildChangedMonths = async (): Promise<void> => {
        await buildMonths(changedMonths);
        changedMonths.clear();
      };

      const save = async (rawDay: RawDay): Promise<void> => {
        await rawData.write(rawDay);
        changedMonths.add(rawDay.day.slice(0, 7));
        rawDay.failed?.forEach((problem) => problems.add(problem));
      };

      const importDays = async (range: DayRange, oldest = range.from): Promise<void> => {
        const chosen = metrics();
        const metricsOfDays = chosen.filter((metric) => !DETAIL_METRICS.includes(metric));
        const days = await readDays({ metrics: metricsOfDays, range, oldest });

        if (signal.aborted) {
          return;
        }

        for (const [day, { responses, failed }] of days) {
          const saved = await rawData.read(day);
          const hasDetails =
            saved !== null && isComplete({ saved, stage: 'details', metrics: chosen, today });
          // Keeps a metric that is now off. Details that are not complete are read again.
          const kept = (saved?.metrics ?? []).filter(
            (name) => hasDetails || !chosen.some((metric) => metric === name),
          );
          await save({
            schemaVersion: 1,
            day,
            importedOn: today,
            metrics: [...new Set([...kept, ...metricsOfDays])],
            responses: { ...saved?.responses, ...responses },
            failed: [
              ...failed,
              ...(hasDetails ? (saved.failed ?? []).filter(isDetailProblem) : []),
            ],
          });
        }
      };

      const importDetails = async (saved: RawDay): Promise<void> => {
        const { day } = saved;
        const details = metrics().filter((metric) => DETAIL_METRICS.includes(metric));
        const { responses, failed } = await readDetails({
          day,
          metrics: details,
          saved: saved.responses,
        });

        if (details.includes('originalFiles')) {
          const ids = activityIds(saved.responses.activities);
          failed.push(
            ...(await saveOriginalFiles({ downloadActivity, rawData, day, activityIds: ids })),
          );
        }

        if (!signal.aborted) {
          await save({
            ...saved,
            importedOn: today,
            metrics: [...new Set([...saved.metrics, ...details])],
            responses: { ...saved.responses, ...responses },
            failed: [
              ...(saved.failed ?? []).filter((problem) => !isDetailProblem(problem)),
              ...failed,
            ],
          });
        }
      };

      const oldestDay = (): CalendarDay =>
        daysBack() === Infinity ? EARLIEST_DAY : addDays(today, 1 - daysBack());

      /** So that nothing older is asked for than what is needed. */
      const oldestMissingDay = async (): Promise<CalendarDay> => {
        for (let day = oldestDay(); day < firstRecentDay; day = addDays(day, 1)) {
          const saved = await rawData.read(day);

          if (!saved || !isComplete({ saved, stage: 'days', metrics: metrics(), today })) {
            return day;
          }
        }

        return firstRecentDay;
      };

      const fillDays = async (): Promise<void> => {
        let emptyDays = 0;
        let oldestMissing: CalendarDay | null = null;

        for (let done = REFRESHED_DAYS; done < daysBack() && !signal.aborted; done += 1) {
          const day = addDays(today, -done);
          const isPastTheStart = emptyDays >= EMPTY_DAYS_BEFORE_STOP || day < EARLIEST_DAY;

          if (daysBack() === Infinity && isPastTheStart) {
            break;
          }

          let saved = await rawData.read(day);

          if (!saved || !isComplete({ saved, stage: 'days', metrics: metrics(), today })) {
            onProgress({ stage: 'days', daysDone: done });
            const oldest = Math.min(daysBack(), done + DAYS_PER_PART) - 1;
            oldestMissing ??= await oldestMissingDay();
            await importDays({ from: addDays(today, -oldest), to: day }, oldestMissing);
            await buildChangedMonths();
            saved = await rawData.read(day);
          }

          emptyDays = saved && hasData(saved) ? 0 : emptyDays + 1;
        }
      };

      const fillDetails = async (): Promise<void> => {
        const oldest = oldestDay();
        const olderDays = (await rawData.days())
          .filter((day) => oldest <= day && day < firstRecentDay)
          .reverse();

        for (const [index, day] of olderDays.entries()) {
          const saved = signal.aborted ? null : await rawData.read(day);

          if (saved && !isComplete({ saved, stage: 'details', metrics: metrics(), today })) {
            onProgress({ stage: 'details', daysDone: REFRESHED_DAYS + index });

            if (!changedMonths.has(day.slice(0, 7))) {
              await buildChangedMonths();
            }

            await importDetails(saved);
          }
        }
      };

      try {
        await importDays({ from: firstRecentDay, to: today });

        for (const day of daysIn({ from: firstRecentDay, to: today }).reverse()) {
          const saved = signal.aborted ? null : await rawData.read(day);

          if (saved) {
            await importDetails(saved);
          }
        }

        await buildChangedMonths();
        await fillDays();
        await fillDetails();
      } finally {
        // Also after a pause or an error, so the daily files match what was saved.
        await buildChangedMonths();
      }

      return [...problems];
    },
    rebuildDailyFiles: async () => {
      const days = await rawData.days();

      for (const day of days) {
        const saved = await rawData.read(day);
        const responses = saved && withoutPeople(saved.responses);

        if (responses) {
          await rawData.write({ ...saved, responses });
        }
      }

      await buildMonths(new Set(days.map((day) => day.slice(0, 7))));
    },
  };
};
