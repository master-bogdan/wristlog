import { addDays, type CalendarDay } from '#common';

import type { DaysByDate, Values } from '../types/chart.types.ts';

export const MINUTES_PER_HOUR = 60;

/** One number per day, by its name in the daily files. */
export const numbersOf = (days: DaysByDate, dates: readonly CalendarDay[], name: string): Values =>
  dates.map((date) => {
    const value = days[date]?.[name];

    return typeof value === 'number' ? value : null;
  });

/** Formats the average of the values that exist, or shows a dash when there are none. */
export const averageOf = (values: Values, format: (value: number) => string): string => {
  const known = values.filter((value) => value !== null);

  return known.length === 0
    ? '–'
    : format(known.reduce((sum, value) => sum + value, 0) / known.length);
};

export const formatHours = (hours: number): string => {
  const minutes = Math.round(hours * MINUTES_PER_HOUR);

  return `${Math.floor(minutes / MINUTES_PER_HOUR)} h ${minutes % MINUTES_PER_HOUR} min`;
};

/** The Monday of the week a day is in. */
export const weekOf = (day: CalendarDay): CalendarDay => {
  const daysSinceMonday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

  return addDays(day, -daysSinceMonday);
};
