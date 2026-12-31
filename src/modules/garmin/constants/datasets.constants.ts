import * as z from 'zod/mini';

import type { CalendarDay, DayRange } from '#common';
import type { MetricId } from '#modules/metrics';

import { GarminFormatError } from '../services/garmin-connection.service.ts';
import type { DatasetId } from '../types/raw-responses.types.ts';

export type DatedItem = { day: CalendarDay; item: object };

export type Dataset = {
  id: DatasetId;
  name: string;
  /** Requested when at least one of these metrics is on. */
  metrics: readonly MetricId[];
  /** `skip` is the number of items already read, for data that comes in pages. */
  path: (range: DayRange, skip: number) => string;
  /** The most days to ask for at once. */
  longestPeriod: number;
  /** Garmin sends an empty list when there is nothing, so no answer at all is a failure. */
  isAlwaysAnswered?: boolean;
  /** Set when an answer holds at most this many items. */
  pageSize?: number;
  /** Splits a response into its days. Throws when Garmin's format has changed. */
  split: (response: unknown) => DatedItem[];
};

// "Loose" objects keep every field Garmin sends, not only the ones named here.
// A date that isn't text counts as missing, so one odd item doesn't cost the others.
const date = z.catch(z.nullish(z.string()), null);
const byCalendarDate = z.array(z.looseObject({ calendarDate: date }));
const summaries = z.object({ data: byCalendarDate });
const hrvDays = z.object({ hrvSummaries: byCalendarDate });
const weightDays = z.object({
  dailyWeightSummaries: z.array(z.looseObject({ summaryDate: date })),
});
const sportEstimate = z.nullish(z.looseObject({ calendarDate: date }));
const vo2MaxDays = z.array(z.looseObject({ generic: sportEstimate, cycling: sportEstimate }));
const activities = z.array(z.looseObject({ startTimeLocal: date }));

const ACTIVITIES_PER_PAGE = 100;
const DAYS_PER_YEAR = 365;
/** Garmin's documented limit for sleep and hydration. */
const DAYS_PER_MONTH = 31;
/** Known to work with real data. A longer answer could be cut off without an error. */
const DAYS_OF_WEIGHT = 28;

/** Skips an item without a date, such as a night without data. If none has one, that's an error. */
const dated = <Item extends object>(
  items: Item[],
  dayOf: (item: Item) => string | null | undefined,
): DatedItem[] => {
  const found = items.flatMap((item) => {
    const day = dayOf(item);

    return day ? [{ day, item }] : [];
  });

  if (items.length > 0 && found.length === 0) {
    throw new GarminFormatError('no dates');
  }

  return found;
};

export const DATASETS: readonly Dataset[] = [
  {
    id: 'dailySummary',
    name: 'daily summary',
    metrics: [
      'heartRate',
      'stress',
      'bodyBattery',
      'respiration',
      'steps',
      'floors',
      'calories',
      'intensityMinutes',
    ],
    path: ({ from, to }) =>
      `/usersummary-service/v2/dailysummaries?startDate=${from}&endDate=${to}`,
    longestPeriod: DAYS_PER_YEAR,
    split: (response) => dated(summaries.parse(response).data, (item) => item.calendarDate),
  },
  {
    id: 'sleep',
    name: 'sleep',
    metrics: ['sleep', 'sleepNeed', 'heartRate', 'bloodOxygen', 'respiration'],
    path: ({ from, to }) =>
      `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${from}&endDate=${to}`,
    longestPeriod: DAYS_PER_MONTH,
    split: (response) => dated(byCalendarDate.parse(response), (item) => item.calendarDate),
  },
  {
    id: 'hrv',
    name: 'heart rate variability',
    metrics: ['hrv'],
    path: ({ from, to }) => `/hrv-service/hrv/daily/${from}/${to}`,
    longestPeriod: DAYS_PER_YEAR,
    split: (response) => dated(hrvDays.parse(response).hrvSummaries, (item) => item.calendarDate),
  },
  {
    id: 'hydration',
    name: 'hydration',
    metrics: ['hydration'],
    path: ({ from, to }) => `/usersummary-service/stats/hydration/daily/${from}/${to}`,
    longestPeriod: DAYS_PER_MONTH,
    split: (response) => dated(byCalendarDate.parse(response), (item) => item.calendarDate),
  },
  {
    id: 'weight',
    name: 'weight',
    metrics: ['weight'],
    path: ({ from, to }) => `/weight-service/weight/range/${from}/${to}`,
    longestPeriod: DAYS_OF_WEIGHT,
    split: (response) =>
      dated(weightDays.parse(response).dailyWeightSummaries, (item) => item.summaryDate),
  },
  {
    id: 'vo2Max',
    name: 'VO2 max',
    metrics: ['vo2Max'],
    path: ({ from, to }) => `/metrics-service/metrics/maxmet/daily/${from}/${to}`,
    longestPeriod: DAYS_PER_YEAR,
    split: (response) =>
      dated(
        vo2MaxDays.parse(response),
        ({ generic, cycling }) => generic?.calendarDate ?? cycling?.calendarDate,
      ),
  },
  {
    id: 'activities',
    name: 'activities',
    metrics: ['activities'],
    isAlwaysAnswered: true,
    pageSize: ACTIVITIES_PER_PAGE,
    path: ({ from, to }, skip) =>
      `/activitylist-service/activities/search/activities?start=${skip}&limit=${ACTIVITIES_PER_PAGE}&startDate=${from}&endDate=${to}`,
    longestPeriod: DAYS_PER_YEAR,
    // The start is written as "2026-12-29 07:30:00", so its first part is the day.
    split: (response) =>
      dated(activities.parse(response), (item) => item.startTimeLocal?.slice(0, 10)),
  },
];

/** Data that Garmin gives for one day at a time. */
type DayDataset = {
  id: DatasetId;
  name: string;
  metric: MetricId;
  /** Null for a day that needs no request. */
  path: (day: CalendarDay, today: CalendarDay) => string | null;
};

const isSunday = (day: CalendarDay): boolean => new Date(`${day}T00:00:00Z`).getUTCDay() === 0;

export const DAY_DATASETS: readonly DayDataset[] = [
  {
    id: 'fitnessAge',
    name: 'fitness age',
    metric: 'fitnessAge',
    // It changes slowly, so one day a week is enough for the past.
    path: (day, today) =>
      day === today || isSunday(day) ? `/fitnessage-service/fitnessage/v2/${day}` : null,
  },
  {
    id: 'heartRateZones',
    name: 'heart rate zones',
    metric: 'heartRateZones',
    // Garmin gives only the zones that apply now, so they are saved with today.
    path: (day, today) => (day === today ? '/biometric-service/heartRateZones/v2' : null),
  },
  {
    id: 'foodLogs',
    name: 'food logs',
    metric: 'foodLogs',
    path: (day) => `/nutrition-service/food/logs/${day}?includeMedia=false`,
  },
  {
    id: 'menstrualCycle',
    name: 'menstrual cycle',
    metric: 'menstrualCycle',
    path: (day, today) =>
      `/periodichealth-service/menstrualcycle/dayview/${day}?todayDate=${today}`,
  },
];

export const WORKOUTS_NAME = 'workouts';
export const ORIGINAL_FILE_NAME = 'original activity file';

/** Details take a request per day or activity. Everything else comes for many days at once. */
export const DETAIL_METRICS: readonly MetricId[] = [
  ...DAY_DATASETS.map(({ metric }) => metric),
  'workouts',
  'originalFiles',
];
const DETAIL_NAMES = [...DAY_DATASETS.map(({ name }) => name), WORKOUTS_NAME, ORIGINAL_FILE_NAME];

export const isDetailProblem = (problem: string): boolean =>
  DETAIL_NAMES.some((name) => problem.startsWith(name));

/** Left out of saved activities unless the person turns activity location on. */
export const LOCATION_FIELDS: ReadonlySet<string> = new Set([
  'startLatitude',
  'startLongitude',
  'endLatitude',
  'endLongitude',
  'locationName',
]);

/** Never saved: the names and photos of the owner and of others, and what others wrote. */
export const PEOPLE_FIELDS: ReadonlySet<string> = new Set([
  'ownerDisplayName',
  'ownerFullName',
  'ownerProfileImageUrlSmall',
  'ownerProfileImageUrlMedium',
  'ownerProfileImageUrlLarge',
  'comments',
  'activityLikeAuthors',
  'activityLikeDisplayNames',
  'activityLikeFullNames',
  'activityLikeProfileImageUrls',
]);
