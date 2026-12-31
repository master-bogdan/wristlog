import { type CalendarDay, type DayRange, daysIn } from '#common';
import type { MetricId } from '#modules/metrics';

import { DATASETS, LOCATION_FIELDS, PEOPLE_FIELDS } from '../constants/datasets.constants.ts';
import type { FetchedDay } from '../types/raw-responses.types.ts';
import type { ReadGarmin } from './garmin-connection.service.ts';
import { withoutFields } from './left-out.service.ts';
import { readPeriod } from './read-period.service.ts';

type FetchDaysInput = { read: ReadGarmin; metrics: readonly MetricId[]; range: DayRange };

/** Reads everything that Garmin gives for many days at once. */
export const fetchDays = async ({
  read,
  metrics,
  range,
}: FetchDaysInput): Promise<Map<CalendarDay, FetchedDay>> => {
  const days = new Map<CalendarDay, FetchedDay>(
    daysIn(range).map((day) => [day, { responses: {}, failed: [] }]),
  );

  const leftOut = metrics.includes('activityLocation')
    ? PEOPLE_FIELDS
    : new Set([...PEOPLE_FIELDS, ...LOCATION_FIELDS]);

  // One request at a time, because Garmin doesn't publish its limits.
  for (const dataset of DATASETS) {
    if (!dataset.metrics.some((metric) => metrics.includes(metric))) {
      continue;
    }

    const { items, failures } = await readPeriod({ read, dataset, range });

    days.forEach(({ responses, failed }, day) => {
      const failure = failures.find((other) => other.range.from <= day && day <= other.range.to);
      const ofDay = items.filter((item) => item.day === day).map(({ item }) => item);

      if (failure) {
        failed.push(`${dataset.name} (${failure.reason})`);
      } else if (dataset.id === 'activities') {
        // Saved even when empty, which removes an activity that was deleted in Garmin.
        responses.activities = ofDay.map((activity) => withoutFields(activity, leftOut));
      } else if (ofDay.length > 0) {
        responses[dataset.id] = ofDay[0];
      }
    });
  }

  return days;
};
