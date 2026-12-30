import { addDays, type CalendarDay } from '#common';
import { fetchDays, type ReadGarmin, toDailyValues } from '#modules/garmin';
import type { DailyValues, MetricId } from '#modules/metrics';
import type { DailyValuesRepository, RawDataRepository } from '#modules/storage';

/** Garmin can still change a day after it ends, so each sync reads the last three days again. */
const REFRESHED_DAYS = 3;

export type SyncDependencies = {
  connect: () => Promise<ReadGarmin>;
  metrics: () => readonly MetricId[];
  rawData: RawDataRepository;
  dailyValues: DailyValuesRepository;
};

export type Sync = {
  /** Imports recent days. Returns the names of data that could not be read. */
  syncRecentDays: (today: CalendarDay) => Promise<string[]>;
  /** Builds every daily file again from the raw files, without contacting Garmin. */
  rebuildDailyFiles: () => Promise<void>;
};

export const createSync = ({ connect, metrics, rawData, dailyValues }: SyncDependencies): Sync => {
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
    syncRecentDays: async (today) => {
      const chosen = metrics();
      const range = { from: addDays(today, 1 - REFRESHED_DAYS), to: today };
      const { days, failed } = await fetchDays({ read: await connect(), metrics: chosen, range });

      for (const [day, responses] of days) {
        const saved = await rawData.read(day);
        // Keeps what was imported earlier for a metric that is now off.
        await rawData.write({
          schemaVersion: 1,
          day,
          metrics: [...new Set([...(saved?.metrics ?? []), ...chosen])],
          responses: { ...saved?.responses, ...responses },
          failed: failed.map(({ id }) => id),
        });
      }

      await buildMonths(new Set([...days.keys()].map((day) => day.slice(0, 7))));

      return failed.map(({ name }) => name);
    },
    rebuildDailyFiles: async () =>
      buildMonths(new Set((await rawData.days()).map((day) => day.slice(0, 7)))),
  };
};
