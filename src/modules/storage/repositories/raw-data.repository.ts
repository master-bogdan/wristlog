import * as z from 'zod/mini';

import type { CalendarDay, FileStore } from '#common';

const rawDaySchema = z.object({
  schemaVersion: z.literal(1),
  day: z.string(),
  /** The day this was last read from Garmin. Older files lack this. */
  importedOn: z.optional(z.string()),
  /** Metrics that were on when this day was imported. */
  metrics: z.array(z.string()),
  /** What Garmin returned, by dataset. */
  responses: z.record(z.string(), z.unknown()),
  /** Datasets Garmin could not deliver in the last import of this day. Older files lack this. */
  failed: z.optional(z.array(z.string())),
});

export type RawDay = z.infer<typeof rawDaySchema>;

export type RawDataRepository = {
  read: (day: CalendarDay) => Promise<RawDay | null>;
  write: (rawDay: RawDay) => Promise<void>;
  /** Every saved day, oldest first. */
  days: () => Promise<CalendarDay[]>;
};

export const createRawDataRepository = (
  files: FileStore,
  dataFolder: () => string,
): RawDataRepository => {
  const pathOf = (day: CalendarDay): string => `${dataFolder()}/raw/${day.slice(0, 4)}/${day}.json`;

  return {
    read: async (day) => {
      const path = pathOf(day);
      const content = await files.read(path);

      if (content === null) {
        return null;
      }

      try {
        return rawDaySchema.parse(JSON.parse(content));
      } catch (cause) {
        throw new Error(`${path} is damaged. Delete it, then sync again.`, { cause });
      }
    },
    write: (rawDay) => files.write(pathOf(rawDay.day), `${JSON.stringify(rawDay, null, 2)}\n`),
    days: async () => {
      const paths = await files.list(`${dataFolder()}/raw`);

      return paths.flatMap((path) => /(\d{4}-\d{2}-\d{2})\.json$/.exec(path)?.[1] ?? []).sort();
    },
  };
};
