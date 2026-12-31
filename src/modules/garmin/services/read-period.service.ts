import { addDays, type DayRange, daysIn } from '#common';

import type { DatedItem, Dataset } from '../constants/datasets.constants.ts';
import {
  GarminLimitError,
  GarminStatusError,
  type ReadGarmin,
  reasonFor,
} from './garmin-connection.service.ts';

type ReadPeriodInput = { read: ReadGarmin; dataset: Dataset; range: DayRange };
type Period = { items: DatedItem[]; failures: { range: DayRange; reason: string }[] };

const readItems = async ({ read, dataset, range }: ReadPeriodInput): Promise<DatedItem[]> => {
  const items: DatedItem[] = [];
  let hasMore = true;

  while (hasMore) {
    const response = await read(dataset.path(range, items.length));
    const page = response === null ? [] : dataset.split(response);
    items.push(...page);
    hasMore = page.length === dataset.pageSize;
  }

  return items;
};

/** When Garmin fails on a period, its halves are read, so one bad day costs only itself. */
export const readPeriod = async ({ read, dataset, range }: ReadPeriodInput): Promise<Period> => {
  try {
    return { items: await readItems({ read, dataset, range }), failures: [] };
  } catch (error) {
    if (error instanceof GarminLimitError) {
      throw error;
    }

    const isGarminsFault = error instanceof GarminStatusError && error.status >= 500;

    if (!isGarminsFault || range.from === range.to) {
      return { items: [], failures: [{ range, reason: reasonFor(error) }] };
    }

    const middle = addDays(range.from, Math.floor(daysIn(range).length / 2));
    const firstHalf = { from: range.from, to: addDays(middle, -1) };
    const first = await readPeriod({ read, dataset, range: firstHalf });
    const second = await readPeriod({ read, dataset, range: { from: middle, to: range.to } });

    return {
      items: [...first.items, ...second.items],
      failures: [...first.failures, ...second.failures],
    };
  }
};
