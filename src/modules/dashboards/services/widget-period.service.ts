import { addDays, type CalendarDay, daysIn } from '#common';

import type { Period } from '../types/card.types.ts';
import type { Widget } from '../types/widget.types.ts';
import { formatDays } from '../utils/formats.utils.ts';
import { DAYS_PER_WEEK, weekOf } from '../utils/weeks.utils.ts';

type Dated = Pick<Widget, 'period' | 'day'>;

export type ResolvedPeriod = {
  first: CalendarDay;
  /** The last day that can have data: never after today in a week, month or year. */
  last: CalendarDay;
  length: Period;
  /** The dates of the whole period. */
  dates: string;
  /** Such as "4 of 7 days", for a week, month or year that isn't over. */
  part: string | null;
};

const lastOfMonth = (day: CalendarDay): CalendarDay => {
  const [year = 0, month = 0] = day.split('-').map(Number);

  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
};

const calendarPeriod = (
  period: 'week' | 'month' | 'year',
  day: CalendarDay,
): { first: CalendarDay; end: CalendarDay } => {
  if (period === 'week') {
    const first = weekOf(day);

    return { first, end: addDays(first, DAYS_PER_WEEK - 1) };
  }

  return period === 'month'
    ? { first: `${day.slice(0, 7)}-01`, end: lastOfMonth(day) }
    : { first: `${day.slice(0, 4)}-01-01`, end: `${day.slice(0, 4)}-12-31` };
};

export const resolvePeriod = ({ period, day }: Dated, today: CalendarDay): ResolvedPeriod => {
  const chosen = day ?? today;

  if (period === 'today' || typeof period === 'number') {
    const first = period === 'today' ? chosen : addDays(chosen, 1 - period);

    return {
      first,
      last: chosen,
      length: period,
      dates: formatDays(first, chosen, today),
      part: null,
    };
  }

  const { first, end } = calendarPeriod(period, chosen);
  const isOver = end <= today;
  // A period that hasn't started yet shows its first day, which has no data.
  const lastSoFar = first > today ? first : today;
  const last = isOver ? end : lastSoFar;
  const length = daysIn({ from: first, to: last }).length;

  return {
    first,
    last,
    length,
    dates: formatDays(first, end, today),
    part: isOver ? null : `${length} of ${daysIn({ from: first, to: end }).length} days`,
  };
};

/** What is unusual is always about one day, and an average needs more than one. */
export const fitPeriod = (widget: Widget): Widget => {
  if (widget.kind === 'worth a look') {
    return { ...widget, period: 'today' };
  }

  return widget.kind === 'what changed' && widget.period === 'today'
    ? { ...widget, period: 30 }
    : widget;
};

const NAMES = { today: 'Today', week: 'This week', month: 'This month', year: 'This year' };

/** What a dynamic widget calls its period. */
export const movingName = (period: Widget['period']): string =>
  typeof period === 'number' ? `Last ${period} days` : NAMES[period];

/** The day for the period before or after this one, never after today. */
export const movePeriod = (
  { period, day }: Dated,
  step: 1 | -1,
  today: CalendarDay,
): CalendarDay => {
  const chosen = day ?? today;
  const moved = (): CalendarDay => {
    if (period === 'month') {
      const first = `${chosen.slice(0, 7)}-01`;

      return step === -1 ? addDays(first, -1) : lastOfMonth(addDays(lastOfMonth(chosen), 1));
    }

    if (period === 'year') {
      return `${Number(chosen.slice(0, 4)) + step}-12-31`;
    }

    const days = { today: 1, week: DAYS_PER_WEEK };

    return addDays(chosen, step * (typeof period === 'number' ? period : days[period]));
  };
  const target = moved();

  return target > today ? today : target;
};
