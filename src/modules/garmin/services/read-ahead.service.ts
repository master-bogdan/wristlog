import { addDays, type CalendarDay, type DayRange } from '#common';

import type { DatedItem, Dataset } from '../constants/datasets.constants.ts';
import type { DatasetId } from '../types/raw-responses.types.ts';
import { type ReadGarmin, stopsSync } from './garmin-connection.service.ts';
import { type PeriodItems, readItems, readPeriod } from './read-period.service.ts';

type ReadAheadInput = {
  dataset: Dataset;
  range: DayRange;
  /** The oldest day that is needed later in this sync. */
  oldest: CalendarDay;
};

/**
 * Reads one kind of data for the days of a range. Garmin allows only so many requests, so this
 * asks for as many older days at once as it can, and keeps them for the next, older range.
 */
export const createAheadReader = (
  read: ReadGarmin,
): ((input: ReadAheadInput) => Promise<PeriodItems>) => {
  const kept = new Map<DatasetId, { from: CalendarDay; items: DatedItem[] }>();
  /** Garmin failed on a long period of these, so they are read range by range. */
  const refused = new Set<DatasetId>();

  return async ({ dataset, range, oldest }) => {
    const { from = null, items: known = [] } = kept.get(dataset.id) ?? {};
    const to = from !== null && from <= range.to ? addDays(from, -1) : range.to;

    if (to < range.from) {
      return { items: known, failures: [] };
    }

    const longest = addDays(to, 1 - dataset.longestPeriod);
    const start = longest > oldest ? longest : oldest;

    if (start < range.from && !refused.has(dataset.id)) {
      try {
        const older = await readItems({ read, dataset, range: { from: start, to } });
        // Nothing for a long period can also mean that it was too long, so a short one must agree.
        const isEmpty =
          older.length === 0 &&
          (await readItems({ read, dataset, range: { from: range.from, to } })).length === 0;

        if (isEmpty || older.length > 0) {
          // All of them, because the next range can overlap with this one.
          const items = [...known, ...older];
          kept.set(dataset.id, { from: start, items });

          return { items, failures: [] };
        }
      } catch (error) {
        if (stopsSync(error)) {
          throw error;
        }
      }

      refused.add(dataset.id);
    }

    const { items, failures } = await readPeriod({
      read,
      dataset,
      range: { from: range.from, to },
    });

    return { items: [...known, ...items], failures };
  };
};
