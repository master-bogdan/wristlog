import * as z from 'zod/mini';

import type { CalendarDay, DayRange } from '#common';
import type { MetricId } from '#modules/metrics';

import type { DatasetId } from '../types/raw-responses.types.ts';

export type DatedItem = { day: CalendarDay; item: object };

export type Dataset = {
  id: DatasetId;
  name: string;
  /** Requested when at least one of these metrics is on. */
  metrics: readonly MetricId[];
  /** `skip` is the number of items already read, for data that comes in pages. */
  path: (range: DayRange, skip: number) => string;
  /** Set when an answer holds at most this many items. */
  pageSize?: number;
  /** Splits a response into its days. Throws when Garmin's format has changed. */
  split: (response: unknown) => DatedItem[];
};

// "Loose" objects keep every field Garmin sends, not only the ones named here.
const byCalendarDate = z.array(z.looseObject({ calendarDate: z.string() }));
const summaries = z.object({ data: byCalendarDate });
const hrvDays = z.object({ hrvSummaries: byCalendarDate });
const weightDays = z.object({
  dailyWeightSummaries: z.array(z.looseObject({ summaryDate: z.string() })),
});
const sportEstimate = z.nullish(z.looseObject({ calendarDate: z.string() }));
const vo2MaxDays = z.array(z.looseObject({ generic: sportEstimate, cycling: sportEstimate }));
const activities = z.array(z.looseObject({ startTimeLocal: z.string() }));

const ACTIVITIES_PER_PAGE = 100;

const withDay = (items: z.infer<typeof byCalendarDate>): DatedItem[] =>
  items.map((item) => ({ day: item.calendarDate, item }));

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
    split: (response) => withDay(summaries.parse(response).data),
  },
  {
    id: 'sleep',
    name: 'sleep',
    metrics: ['sleep', 'sleepNeed', 'heartRate', 'bloodOxygen', 'respiration'],
    path: ({ from, to }) =>
      `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${from}&endDate=${to}`,
    split: (response) => withDay(byCalendarDate.parse(response)),
  },
  {
    id: 'hrv',
    name: 'heart rate variability',
    metrics: ['hrv'],
    path: ({ from, to }) => `/hrv-service/hrv/daily/${from}/${to}`,
    split: (response) => withDay(hrvDays.parse(response).hrvSummaries),
  },
  {
    id: 'hydration',
    name: 'hydration',
    metrics: ['hydration'],
    path: ({ from, to }) => `/usersummary-service/stats/hydration/daily/${from}/${to}`,
    split: (response) => withDay(byCalendarDate.parse(response)),
  },
  {
    id: 'weight',
    name: 'weight',
    metrics: ['weight'],
    path: ({ from, to }) => `/weight-service/weight/range/${from}/${to}`,
    split: (response) =>
      weightDays
        .parse(response)
        .dailyWeightSummaries.map((item) => ({ day: item.summaryDate, item })),
  },
  {
    id: 'vo2Max',
    name: 'VO2 max',
    metrics: ['vo2Max'],
    path: ({ from, to }) => `/metrics-service/metrics/maxmet/daily/${from}/${to}`,
    split: (response) =>
      vo2MaxDays.parse(response).flatMap((item) => {
        const day = item.generic?.calendarDate ?? item.cycling?.calendarDate;

        return day ? [{ day, item }] : [];
      }),
  },
  {
    id: 'activities',
    name: 'activities',
    metrics: ['activities'],
    pageSize: ACTIVITIES_PER_PAGE,
    path: ({ from, to }, skip) =>
      `/activitylist-service/activities/search/activities?start=${skip}&limit=${ACTIVITIES_PER_PAGE}&startDate=${from}&endDate=${to}`,
    // The start is written as "2026-12-29 07:30:00", so its first part is the day.
    split: (response) =>
      activities.parse(response).map((item) => ({ day: item.startTimeLocal.slice(0, 10), item })),
  },
];

/** Left out of saved activities unless the person turns activity location on. */
export const LOCATION_FIELDS: ReadonlySet<string> = new Set([
  'startLatitude',
  'startLongitude',
  'endLatitude',
  'endLongitude',
  'locationName',
]);
