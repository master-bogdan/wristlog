import type { CalendarDay } from '#common';

export const MINUTES_PER_HOUR = 60;

const shortDay = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

export const formatDay = (day: CalendarDay): string =>
  shortDay.format(new Date(`${day}T00:00:00Z`));

export const formatWhole = (value: number): string => Math.round(value).toLocaleString();

export const formatDecimal = (value: number): string =>
  value.toLocaleString(undefined, { maximumFractionDigits: 1 });

export const formatHours = (hours: number): string => {
  const total = Math.round(hours * MINUTES_PER_HOUR);
  const minutes = `${total % MINUTES_PER_HOUR} min`;

  return total < MINUTES_PER_HOUR
    ? minutes
    : `${Math.floor(total / MINUTES_PER_HOUR)} h ${minutes}`;
};
