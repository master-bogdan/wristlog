import type { MetricId } from '#modules/metrics';

import type { DatasetId } from '../types/raw-responses.types.ts';

type Reading = {
  /** Its name in the daily files. Changing one breaks other people's scripts. */
  name: string;
  metric: MetricId;
  dataset: DatasetId;
  /** Where Garmin puts it. */
  path: string;
  convert?: (value: number) => number;
};

const toMinutes = (seconds: number): number => Math.round(seconds / 60);

// Garmin documents kilograms, but its other services send grams. Nobody weighs over 1,000 kg.
const toKilograms = (weight: number): number => (weight > 1000 ? weight / 1000 : weight);

export const READINGS: readonly Reading[] = [
  { name: 'sleepScore', metric: 'sleep', dataset: 'sleep', path: 'sleepScores.overall.value' },
  {
    name: 'sleepMinutes',
    metric: 'sleep',
    dataset: 'sleep',
    path: 'sleepTimeSeconds',
    convert: toMinutes,
  },
  {
    name: 'deepSleepMinutes',
    metric: 'sleep',
    dataset: 'sleep',
    path: 'deepSleepSeconds',
    convert: toMinutes,
  },
  {
    name: 'lightSleepMinutes',
    metric: 'sleep',
    dataset: 'sleep',
    path: 'lightSleepSeconds',
    convert: toMinutes,
  },
  {
    name: 'remSleepMinutes',
    metric: 'sleep',
    dataset: 'sleep',
    path: 'remSleepSeconds',
    convert: toMinutes,
  },
  {
    name: 'awakeMinutes',
    metric: 'sleep',
    dataset: 'sleep',
    path: 'awakeSleepSeconds',
    convert: toMinutes,
  },
  { name: 'overnightHrv', metric: 'hrv', dataset: 'hrv', path: 'lastNightAvg' },
  { name: 'weeklyHrv', metric: 'hrv', dataset: 'hrv', path: 'weeklyAvg' },
  {
    name: 'restingHeartRate',
    metric: 'heartRate',
    dataset: 'dailySummary',
    path: 'heartRate.restingValue',
  },
  { name: 'overnightHeartRate', metric: 'heartRate', dataset: 'sleep', path: 'avgHeartRate' },
  {
    name: 'lowestHeartRate',
    metric: 'heartRate',
    dataset: 'dailySummary',
    path: 'heartRate.minValue',
  },
  {
    name: 'highestHeartRate',
    metric: 'heartRate',
    dataset: 'dailySummary',
    path: 'heartRate.maxValue',
  },
  { name: 'stress', metric: 'stress', dataset: 'dailySummary', path: 'stress.avgLevel' },
  {
    name: 'highestBodyBattery',
    metric: 'bodyBattery',
    dataset: 'dailySummary',
    path: 'bodyBattery.maxValue',
  },
  {
    name: 'lowestBodyBattery',
    metric: 'bodyBattery',
    dataset: 'dailySummary',
    path: 'bodyBattery.minValue',
  },
  { name: 'bloodOxygen', metric: 'bloodOxygen', dataset: 'sleep', path: 'averageSpO2Value' },
  { name: 'lowestBloodOxygen', metric: 'bloodOxygen', dataset: 'sleep', path: 'lowestSpO2Value' },
  { name: 'steps', metric: 'steps', dataset: 'dailySummary', path: 'movement.steps.value' },
  {
    name: 'runningVo2Max',
    metric: 'vo2Max',
    dataset: 'vo2Max',
    path: 'generic.vo2MaxPreciseValue',
  },
  {
    name: 'cyclingVo2Max',
    metric: 'vo2Max',
    dataset: 'vo2Max',
    path: 'cycling.vo2MaxPreciseValue',
  },
  {
    name: 'weightKg',
    metric: 'weight',
    dataset: 'weight',
    path: 'latestWeight.weight',
    convert: toKilograms,
  },
  { name: 'hydrationMl', metric: 'hydration', dataset: 'hydration', path: 'valueInML' },
];
