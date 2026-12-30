import { addDays, type CalendarDay, daysIn } from '#common';
import type { Activity } from '#modules/metrics';

import type {
  ChartModel,
  ChartsInput,
  DaysByDate,
  Series,
  SeriesColor,
  Units,
} from '../types/chart.types.ts';
import {
  averageOf,
  formatHours,
  MINUTES_PER_HOUR,
  numbersOf,
  weekOf,
} from '../utils/chart-numbers.utils.ts';

/** More colors than this can't all be told apart, so the other sports share a gray. */
const SPORT_COLORS: readonly SeriesColor[] = ['blue', 'orange', 'aqua'];
const OTHER = 'Other';
const DISTANCE = {
  metric: { name: 'Kilometers', unit: 'km', perKilometer: 1 },
  imperial: { name: 'Miles', unit: 'mi', perKilometer: 0.621371 },
} satisfies Record<Units, object>;

/** Garmin has many kinds of each sport, such as "trail_running" and "treadmill_running". */
const FAMILIES: readonly [part: string, sport: string][] = [
  ['running', 'Running'],
  ['cycling', 'Cycling'],
  ['biking', 'Cycling'],
  ['swimming', 'Swimming'],
  ['walking', 'Walking'],
  ['hiking', 'Hiking'],
];

const sportOf = ({ type = 'other' }: Activity): string => {
  const family = FAMILIES.find(([part]) => type.includes(part));
  const words = type.replaceAll('_', ' ');

  return family?.[1] ?? `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
};

const activitiesOf = (days: DaysByDate, date: CalendarDay): Activity[] => {
  const activities = days[date]?.activities;

  return Array.isArray(activities) ? activities : [];
};

/**
 * The sports with the most time in everything that was loaded, not only in the chosen period, so
 * a sport keeps its color when the period changes.
 */
const mainSports = (days: DaysByDate): string[] => {
  const minutes = new Map<string, number>();

  for (const activity of Object.keys(days).flatMap((date) => activitiesOf(days, date))) {
    const sport = sportOf(activity);
    minutes.set(sport, (minutes.get(sport) ?? 0) + (activity.minutes ?? 0));
  }

  return [...minutes]
    .sort(([, first], [, second]) => second - first)
    .slice(0, SPORT_COLORS.length)
    .map(([sport]) => sport);
};

export const activityCharts = ({
  days,
  today,
  period,
  metrics,
  units,
}: ChartsInput): ChartModel[] => {
  const from = addDays(today, 1 - period);
  const charts: ChartModel[] = [];

  if (metrics.includes('steps')) {
    const dates = daysIn({ from, to: today });
    const values = numbersOf(days, dates, 'steps');
    const format = (steps: number): string => Math.round(steps).toLocaleString();
    charts.push({
      title: 'Steps',
      unit: 'Per day',
      form: 'bars',
      dates,
      isWeekly: false,
      series: [{ name: 'Steps', color: 'blue', values }],
      headlines: [{ label: 'Average per day', value: averageOf(values, format) }],
      format,
    });
  }

  if (!metrics.includes('activities')) {
    return charts;
  }

  // A week shows one bar per day. Longer periods show whole weeks, so the first is not cut off.
  const isWeekly = period > 7;
  const activityDays = daysIn({ from: isWeekly ? weekOf(from) : from, to: today });
  const dates = isWeekly ? [...new Set(activityDays.map(weekOf))] : activityDays;
  const main = mainSports(days);
  const { name, unit, perKilometer } = DISTANCE[units];

  const perSport = (amountOf: (activity: Activity) => number): Series[] =>
    [...main, OTHER].flatMap((sport, index) => {
      const values = dates.map((date) =>
        activityDays
          .filter((day) => (isWeekly ? weekOf(day) : day) === date)
          .flatMap((day) => activitiesOf(days, day))
          .filter((activity) =>
            sport === OTHER ? !main.includes(sportOf(activity)) : sportOf(activity) === sport,
          )
          .reduce((sum, activity) => sum + amountOf(activity), 0),
      );
      const isEmpty = values.every((value) => value === 0);

      return isEmpty ? [] : [{ name: sport, color: SPORT_COLORS[index] ?? 'gray', values }];
    });
  const totalOf = (series: Series[], format: (value: number) => string): string =>
    format(series.flatMap(({ values }) => values).reduce<number>((sum, v) => sum + (v ?? 0), 0));

  const time = perSport(({ minutes = 0 }) => minutes / MINUTES_PER_HOUR);
  const distance = perSport(({ distanceKm = 0 }) => distanceKm * perKilometer);
  const formatDistance = (value: number): string =>
    `${value.toLocaleString(undefined, { maximumFractionDigits: 1 })} ${unit}`;
  const base = { form: 'bars', dates, isWeekly } as const;

  return [
    ...charts,
    {
      ...base,
      title: 'Time per sport',
      unit: 'Hours',
      series: time,
      headlines: [{ label: 'Total', value: totalOf(time, formatHours) }],
      format: formatHours,
    },
    {
      ...base,
      title: 'Distance per sport',
      unit: name,
      series: distance,
      headlines: [{ label: 'Total', value: totalOf(distance, formatDistance) }],
      format: formatDistance,
    },
  ];
};
