import { addDays, type CalendarDay, type DayRange, daysIn } from '#common';

import type { DatedItem, Dataset } from '../constants/datasets.constants.ts';
import {
  GarminFormatError,
  GarminLimitError,
  GarminStatusError,
  type ReadGarmin,
  reasonFor,
} from './garmin-connection.service.ts';

type ReadPeriodInput = { read: ReadGarmin; dataset: Dataset; range: DayRange };
type SingleRequest = {
  day: CalendarDay;
  path: string;
  toItem?: (answer: object) => object;
};
type ReadOneByOneInput = {
  read: ReadGarmin;
  requests: readonly SingleRequest[];
  /** True when a refusal means the person has no access to any of it. */
  stopsWhenRefused: boolean;
};

export type Period = { items: DatedItem[]; failures: { range: DayRange; reason: string }[] };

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

/** For data that needs a request per day or per activity. */
export const readOneByOne = async ({
  read,
  requests,
  stopsWhenRefused,
}: ReadOneByOneInput): Promise<Period> => {
  const period: Period = { items: [], failures: [] };
  let refusal: string | null = null;

  for (const { day, path, toItem } of requests) {
    const range = { from: day, to: day };

    if (refusal !== null) {
      period.failures.push({ range, reason: refusal });
      continue;
    }

    try {
      const answer = await read(path);

      if (typeof answer !== 'object') {
        throw new GarminFormatError('not a list or an object');
      }

      if (answer !== null) {
        period.items.push({ day, item: toItem ? toItem(answer) : answer });
      }
    } catch (error) {
      if (error instanceof GarminLimitError) {
        throw error;
      }

      const reason = reasonFor(error);
      const isRefusal =
        stopsWhenRefused && error instanceof GarminStatusError && error.status === 403;
      refusal = isRefusal ? reason : null;
      period.failures.push({ range, reason });
    }
  }

  return period;
};
