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

const ZONES = [1, 2, 3, 4, 5];

const minutesInZones = (activity: unknown): number[] | undefined => {
  const seconds = ZONES.map((zone) => numberAt(activity, `hrTimeInZone_${zone}`));

  return seconds.every((value) => value === undefined)
    ? undefined
    : seconds.map((value = 0) => Math.round(value / 60));
};

const workoutNames = (
  allWorkouts: unknown,
  activityId: number | undefined,
): string[] | undefined => {
  const entries: unknown[] = Array.isArray(allWorkouts) ? allWorkouts : [];
  const ofActivity = entries.find((entry) => numberAt(entry, 'activityId') === activityId);
  const workouts = valueAt(ofActivity, 'workouts');
  const names = (Array.isArray(workouts) ? workouts : []).flatMap(
    (workout) => textAt(workout, 'workoutName') ?? [],
  );

  return names.length > 0 ? names : undefined;
};

type ToActivityInput = { raw: unknown; allWorkouts: unknown; metrics: readonly string[] };

const toActivity = ({ raw, allWorkouts, metrics }: ToActivityInput): Activity => {
  const id = numberAt(raw, 'activityId');
  const seconds = numberAt(raw, 'duration');
  const meters = numberAt(raw, 'distance');

  return {
    id,
    type: textAt(raw, 'activityType.typeKey'),
    name: textAt(raw, 'activityName'),
    start: textAt(raw, 'startTimeLocal'),
    minutes: seconds === undefined ? undefined : Math.round(seconds / 60),
    distanceKm: meters === undefined ? undefined : Math.round(meters / 10) / 100,
    averageHeartRate: numberAt(raw, 'averageHR'),
    calories: numberAt(raw, 'calories'),
    minutesInZones: metrics.includes('heartRateZones') ? minutesInZones(raw) : undefined,
    workouts: metrics.includes('workouts') ? workoutNames(allWorkouts, id) : undefined,
  };
};

/** Builds the clean values of one day, only for metrics that were on when it was imported. */
export const toDailyValues = (
  responses: Record<string, unknown>,
  metrics: readonly string[],
): DailyValues => {
  const values: DailyValues = {};

  for (const { name, metric, dataset, path, convert, isZeroMissing } of READINGS) {
    const value = metrics.includes(metric) ? numberAt(responses[dataset], path) : undefined;

    const isMissing = value === undefined || (value === 0 && isZeroMissing);

    if (!isMissing) {
      values[name] = convert ? convert(value) : value;
    }
  }

  const hrvStatus = metrics.includes('hrv') ? textAt(responses.hrv, 'status') : undefined;

  if (hrvStatus !== undefined) {
    values.hrvStatus = hrvStatus;
  }

  if (metrics.includes('heartRateZones') && Array.isArray(responses.heartRateZones)) {
    const bySport: unknown[] = responses.heartRateZones;
    const zones = bySport.find((entry) => textAt(entry, 'sport') === 'DEFAULT') ?? bySport[0];

    for (const zone of ZONES) {
      const start = numberAt(zones, `zone${zone}Floor`);

      if (start !== undefined) {
        values[`zone${zone}Start`] = start;
      }
    }
  }

  const { activities } = responses;

  if (metrics.includes('activities') && Array.isArray(activities)) {
    values.activities = activities.map((raw) =>
      toActivity({ raw, allWorkouts: responses.workouts, metrics }),
    );
  }

  return values;
};
