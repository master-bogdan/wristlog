import { addDays, type CalendarDay, type DayRange, daysIn } from '#common';
import type { MetricId } from '#modules/metrics';

import {
  type Dataset,
  DATASETS,
  type DatedItem,
  LOCATION_FIELDS,
} from '../constants/datasets.constants.ts';
import type { RawResponses } from '../types/raw-responses.types.ts';
import {
  GarminLimitError,
  GarminSilenceError,
  GarminStatusError,
  type ReadGarmin,
} from './garmin-connection.service.ts';

export type FetchedDay = {
  responses: RawResponses;
  /** What could not be read for this day and why, such as "sleep (HTTP 500)". */
  failed: string[];
};

type FetchDaysInput = { read: ReadGarmin; metrics: readonly MetricId[]; range: DayRange };
type ReadPeriodInput = { read: ReadGarmin; dataset: Dataset; range: DayRange };
type Period = { items: DatedItem[]; failures: { range: DayRange; reason: string }[] };

const withoutLocation = (activity: object): object =>
  Object.fromEntries(Object.entries(activity).filter(([field]) => !LOCATION_FIELDS.has(field)));

/** Never passes on the text of an unknown error, because it can quote Garmin's answer. */
const reasonFor = (error: unknown): string => {
  if (error instanceof GarminStatusError) {
    return `HTTP ${error.status}`;
  }

  return error instanceof GarminSilenceError ? 'no answer' : 'unexpected answer';
};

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
const readPeriod = async ({ read, dataset, range }: ReadPeriodInput): Promise<Period> => {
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

export const fetchDays = async ({
  read,
  metrics,
  range,
}: FetchDaysInput): Promise<Map<CalendarDay, FetchedDay>> => {
  const days = new Map<CalendarDay, FetchedDay>(
    daysIn(range).map((day) => [day, { responses: {}, failed: [] }]),
  );
  const isNeeded = (neededBy: readonly MetricId[]): boolean =>
    neededBy.some((metric) => metrics.includes(metric));

  // One request at a time, because Garmin doesn't publish its limits.
  for (const dataset of DATASETS.filter((candidate) => isNeeded(candidate.metrics))) {
    const { items, failures } = await readPeriod({ read, dataset, range });

    days.forEach(({ responses, failed }, day) => {
      const failure = failures.find((other) => other.range.from <= day && day <= other.range.to);
      const ofDay = items.filter((item) => item.day === day).map(({ item }) => item);

      if (failure) {
        failed.push(`${dataset.name} (${failure.reason})`);
      } else if (dataset.id === 'activities') {
        // Saved even when empty, which removes an activity that was deleted in Garmin.
        responses.activities = metrics.includes('activityLocation')
          ? ofDay
          : ofDay.map(withoutLocation);
      } else if (ofDay.length > 0) {
        responses[dataset.id] = ofDay[0];
      }
    });
  }

  return days;
};
