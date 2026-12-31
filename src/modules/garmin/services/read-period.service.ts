import { addDays, type DayRange, daysIn } from '#common';

import type { DatedItem, Dataset } from '../constants/datasets.constants.ts';
import {
  GarminFormatError,
  GarminStatusError,
  type ReadGarmin,
  reasonFor,
  stopsSync,
} from './garmin-connection.service.ts';

type ReadPeriodInput = { read: ReadGarmin; dataset: Dataset; range: DayRange };
export type PeriodItems = { items: DatedItem[]; failures: { range: DayRange; reason: string }[] };

export const readItems = async ({
  read,
  dataset,
  range,
}: ReadPeriodInput): Promise<DatedItem[]> => {
  const items: DatedItem[] = [];
  let hasMore = true;
  let received = 0;
  let lastPage = '';

  while (hasMore) {
    const response = await read(dataset.path(range, received));

    if (response === null && dataset.isAlwaysAnswered) {
      throw new GarminFormatError('no list');
    }

    const size = Array.isArray(response) ? response.length : 0;
    const page = JSON.stringify(response);

    if (size > 0 && page === lastPage) {
      throw new GarminFormatError('the same page twice');
    }

    items.push(...(response === null ? [] : dataset.split(response)));
    received += size;
    lastPage = page;
    // Counts what Garmin sent, because items without a date are left out.
    hasMore = size === dataset.pageSize;
  }

  return items;
};

/** When Garmin fails on a period, its halves are read, so one bad day costs only itself. */
export const readPeriod = async ({
  read,
  dataset,
  range,
}: ReadPeriodInput): Promise<PeriodItems> => {
  try {
    return { items: await readItems({ read, dataset, range }), failures: [] };
  } catch (error) {
    if (stopsSync(error)) {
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
