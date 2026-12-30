import type { Activity, DailyValues } from '#modules/metrics';

import { READINGS } from '../constants/readings.constants.ts';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const valueAt = (source: unknown, path: string): unknown =>
  path
    .split('.')
    .reduce<unknown>((value, key) => (isRecord(value) ? value[key] : undefined), source);

/** Garmin writes −1 or −2 when the watch has no reading, so negative numbers count as missing. */
const numberAt = (source: unknown, path: string): number | undefined => {
  const value = valueAt(source, path);

  return typeof value === 'number' && value >= 0 ? value : undefined;
};

const textAt = (source: unknown, path: string): string | undefined => {
  const value = valueAt(source, path);

  return typeof value === 'string' ? value : undefined;
};

const toActivity = (raw: unknown): Activity => {
  const seconds = numberAt(raw, 'duration');
  const meters = numberAt(raw, 'distance');

  return {
    id: numberAt(raw, 'activityId'),
    type: textAt(raw, 'activityType.typeKey'),
    name: textAt(raw, 'activityName'),
    start: textAt(raw, 'startTimeLocal'),
    minutes: seconds === undefined ? undefined : Math.round(seconds / 60),
    distanceKm: meters === undefined ? undefined : Math.round(meters / 10) / 100,
    averageHeartRate: numberAt(raw, 'averageHR'),
    calories: numberAt(raw, 'calories'),
  };
};

/** Builds the clean values of one day, only for metrics that were on when it was imported. */
export const toDailyValues = (
  responses: Record<string, unknown>,
  metrics: readonly string[],
): DailyValues => {
  const values: DailyValues = {};

  for (const { name, metric, dataset, path, convert } of READINGS) {
    const value = metrics.includes(metric) ? numberAt(responses[dataset], path) : undefined;

    if (value !== undefined) {
      values[name] = convert ? convert(value) : value;
    }
  }

  const hrvStatus = metrics.includes('hrv') ? textAt(responses.hrv, 'status') : undefined;

  if (hrvStatus !== undefined) {
    values.hrvStatus = hrvStatus;
  }

  const { activities } = responses;

  if (metrics.includes('activities') && Array.isArray(activities)) {
    values.activities = activities.map(toActivity);
  }

  return values;
};
