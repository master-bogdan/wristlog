import { type CalendarDay, type DayRange, daysIn } from '#common';
import type { MetricId } from '#modules/metrics';

import {
  type Dataset,
  DATASETS,
  type DatedItem,
  LOCATION_FIELDS,
} from '../constants/datasets.constants.ts';
import type { DatasetId, RawResponses } from '../types/raw-responses.types.ts';
import { GarminLimitError, type ReadGarmin } from './garmin-connection.service.ts';

export type FetchedDays = {
  days: Map<CalendarDay, RawResponses>;
  /** Datasets that could not be read. The others are still usable. */
  failed: { id: DatasetId; name: string }[];
};

type FetchDaysInput = { read: ReadGarmin; metrics: readonly MetricId[]; range: DayRange };

const withoutLocation = (activity: object): object =>
  Object.fromEntries(Object.entries(activity).filter(([field]) => !LOCATION_FIELDS.has(field)));

const readItems = async (
  read: ReadGarmin,
  dataset: Dataset,
  range: DayRange,
): Promise<DatedItem[]> => {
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

export const fetchDays = async ({ read, metrics, range }: FetchDaysInput): Promise<FetchedDays> => {
  const days = new Map<CalendarDay, RawResponses>(daysIn(range).map((day) => [day, {}]));
  const failed: FetchedDays['failed'] = [];
  const isNeeded = (neededBy: readonly MetricId[]): boolean =>
    neededBy.some((metric) => metrics.includes(metric));

  // One request at a time, because Garmin doesn't publish its limits.
  for (const dataset of DATASETS.filter((candidate) => isNeeded(candidate.metrics))) {
    try {
      const items = await readItems(read, dataset, range);

      days.forEach((responses, day) => {
        const ofDay = items.filter((item) => item.day === day).map(({ item }) => item);

        if (dataset.id === 'activities') {
          // Saved even when empty, which removes an activity that was deleted in Garmin.
          responses.activities = metrics.includes('activityLocation')
            ? ofDay
            : ofDay.map(withoutLocation);
        } else if (ofDay.length > 0) {
          responses[dataset.id] = ofDay[0];
        }
      });
    } catch (error) {
      if (error instanceof GarminLimitError) {
        throw error;
      }

      failed.push({ id: dataset.id, name: dataset.name });
    }
  }

  return { days, failed };
};
