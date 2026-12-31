import * as z from 'zod/mini';

import { type CalendarDay, type DayRange, daysIn, type FileStore, ReadableError } from '#common';
import type { DailyValues } from '#modules/metrics';

const activitySchema = z.object({
  id: z.optional(z.number()),
  type: z.optional(z.string()),
  name: z.optional(z.string()),
  start: z.optional(z.string()),
  minutes: z.optional(z.number()),
  distanceKm: z.optional(z.number()),
  averageHeartRate: z.optional(z.number()),
  calories: z.optional(z.number()),
  minutesInZones: z.optional(z.array(z.number())),
  workouts: z.optional(z.array(z.string())),
});
const monthSchema = z.object({
  schemaVersion: z.literal(1),
  days: z.record(
    z.string(),
    z.record(z.string(), z.union([z.number(), z.string(), z.array(activitySchema)])),
  ),
});

export type DailyValuesRepository = {
  /** Replaces the file of a month, written as YYYY-MM. */
  writeMonth: (month: string, days: Record<CalendarDay, DailyValues>) => Promise<void>;
  /** The saved days of a period. Days without a file are left out. */
  readDays: (range: DayRange) => Promise<Record<CalendarDay, DailyValues>>;
};

export const createDailyValuesRepository = (
  files: FileStore,
  dataFolder: () => string,
): DailyValuesRepository => {
  const pathOf = (month: string): string => `${dataFolder()}/daily/${month}.json`;

  const readMonth = async (month: string): Promise<Record<CalendarDay, DailyValues>> => {
    const path = pathOf(month);
    const content = await files.read(path);

    if (content === null) {
      return {};
    }

    try {
      return monthSchema.parse(JSON.parse(content)).days;
    } catch (cause) {
      throw new ReadableError(`${path} is damaged. Run "Rebuild daily files from saved data".`, {
        cause,
      });
    }
  };

  return {
    writeMonth: (month, days) =>
      files.write(pathOf(month), `${JSON.stringify({ schemaVersion: 1, days }, null, 2)}\n`),
    readDays: async (range) => {
      const months = [...new Set(daysIn(range).map((day) => day.slice(0, 7)))];
      const days = await Promise.all(months.map(readMonth));

      return Object.fromEntries(
        days
          .flatMap((month) => Object.entries(month))
          .filter(([day]) => range.from <= day && day <= range.to),
      );
    },
  };
};
