import type { CalendarDay, FileStore } from '#common';
import type { DailyValues } from '#modules/metrics';

export type DailyValuesRepository = {
  /** Replaces the file of a month, written as YYYY-MM. */
  writeMonth: (month: string, days: Record<CalendarDay, DailyValues>) => Promise<void>;
};

export const createDailyValuesRepository = (
  files: FileStore,
  dataFolder: () => string,
): DailyValuesRepository => ({
  writeMonth: (month, days) =>
    files.write(
      `${dataFolder()}/daily/${month}.json`,
      `${JSON.stringify({ schemaVersion: 1, days }, null, 2)}\n`,
    ),
});
