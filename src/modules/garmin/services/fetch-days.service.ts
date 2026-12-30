import { type CalendarDay, type DayRange, daysIn } from '#common';
import type { MetricId } from '#modules/metrics';

import { DATASETS, DAY_DATASETS, LOCATION_FIELDS } from '../constants/datasets.constants.ts';
import type { DatasetId, RawResponses } from '../types/raw-responses.types.ts';
import type { ReadGarmin } from './garmin-connection.service.ts';
import { type Period, readOneByOne, readPeriod } from './read-period.service.ts';

export type FetchedDay = {
  responses: RawResponses;
  /** What could not be read for this day and why, such as "sleep (HTTP 500)". */
  failed: string[];
};

type FetchDaysInput = {
  read: ReadGarmin;
  metrics: readonly MetricId[];
  range: DayRange;
  today: CalendarDay;
};

const withoutLocation = (activity: object): object =>
  Object.fromEntries(Object.entries(activity).filter(([field]) => !LOCATION_FIELDS.has(field)));

export const activityIds = ({ activities }: RawResponses): number[] =>
  (Array.isArray(activities) ? activities : []).flatMap((activity: unknown) => {
    const isKnown = typeof activity === 'object' && activity !== null && 'activityId' in activity;

    return isKnown && typeof activity.activityId === 'number' ? [activity.activityId] : [];
  });

export const fetchDays = async ({
  read,
  metrics,
  range,
  today,
}: FetchDaysInput): Promise<Map<CalendarDay, FetchedDay>> => {
  const days = new Map<CalendarDay, FetchedDay>(
    daysIn(range).map((day) => [day, { responses: {}, failed: [] }]),
  );
  const isNeeded = (dataset: { metrics: readonly MetricId[] }): boolean =>
    dataset.metrics.some((metric) => metrics.includes(metric));

  const addToDays = (
    { id, name }: { id: DatasetId; name: string },
    { items, failures }: Period,
  ): void => {
    days.forEach(({ responses, failed }, day) => {
      const failure = failures.find((other) => other.range.from <= day && day <= other.range.to);
      const ofDay = items.filter((item) => item.day === day).map(({ item }) => item);

      if (failure) {
        failed.push(`${name} (${failure.reason})`);
      } else if (id === 'activities' || id === 'workouts') {
        // Saved even when empty, which removes an activity that was deleted in Garmin.
        responses[id] = metrics.includes('activityLocation') ? ofDay : ofDay.map(withoutLocation);
      } else if (ofDay.length > 0) {
        responses[id] = ofDay[0];
      }
    });
  };

  // One request at a time, because Garmin doesn't publish its limits.
  for (const dataset of DATASETS.filter(isNeeded)) {
    addToDays(dataset, await readPeriod({ read, dataset, range }));
  }

  for (const dataset of DAY_DATASETS.filter(isNeeded)) {
    const requests = daysIn(range).flatMap((day) => {
      const path = dataset.path(day, today);

      return path === null ? [] : [{ day, path }];
    });
    addToDays(dataset, await readOneByOne({ read, requests, stopsWhenRefused: true }));
  }

  if (metrics.includes('workouts')) {
    const requests = [...days].flatMap(([day, { responses }]) =>
      activityIds(responses).map((activityId) => ({
        day,
        path: `/activity-service/activity/${activityId}/workouts`,
        toItem: (workouts: object) => ({ activityId, workouts }),
      })),
    );
    const workouts = await readOneByOne({ read, requests, stopsWhenRefused: false });
    addToDays({ id: 'workouts', name: 'workouts' }, workouts);
  }

  return days;
};
