import { addDays, type CalendarDay } from '#common';

export const DAYS_PER_WEEK = 7;

/** The Monday of the week a day is in. */
export const weekOf = (day: CalendarDay): CalendarDay => {
  const daysSinceMonday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % DAYS_PER_WEEK;

  return addDays(day, -daysSinceMonday);
};
