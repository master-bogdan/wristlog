import { addDays, type CalendarDay, daysIn } from '#common';
import type { MetricId } from '#modules/metrics';

import type { CardDefinition, DaysByDate, Period, Units, ValueOf } from '../types/card.types.ts';
import type { Values } from '../types/chart.types.ts';
import { type Range, sideOf, usualRange } from './usual-range.service.ts';

/** The longest period and the same number of days before it, to compare with. */
export const DAYS_LOADED = 180;

export type CardsInput = {
  days: DaysByDate;
  today: CalendarDay;
  period: Period;
  metrics: readonly MetricId[];
  units: Units;
};

/** Everything known about one card. All lists have one entry per day and end with today. */
export type CardHistory = {
  dates: CalendarDay[];
  values: Values;
  /** Without today, when its value is not final. */
  finalValues: Values;
  ranges: (Range | null)[];
  goals: Values;
  /** The second number of the card, if it has one. */
  seconds: Values;
  /** Out of the usual range, in the direction worth a look. */
  isUnusual: boolean[];
};

export const readHistory = (
  { valueOf, second, range, goal, watchFor, changesDuringDay = false }: CardDefinition,
  { days, today, metrics }: CardsInput,
): CardHistory => {
  const dates = daysIn({ from: addDays(today, 1 - DAYS_LOADED), to: today });
  const read = (reader: ValueOf | undefined): Values =>
    dates.map((date) => {
      const day = days[date];

      return day && reader ? reader(day) : null;
    });
  const values = read(valueOf);
  const finalValues = values.map((value, index) =>
    changesDuringDay && index === values.length - 1 ? null : value,
  );
  const rangeAt = (index: number): Range | null => {
    if (range === 'last 60 days') {
      return usualRange(values, index);
    }

    const day = days[dates[index] ?? ''];
    const low = day && range ? range.lowOf(day) : null;
    const high = day && range ? range.highOf(day) : null;

    return low === null || high === null ? null : { low, high };
  };
  const ranges = dates.map((_, index) => rangeAt(index));
  const isGoalOn = goal !== undefined && metrics.includes(goal.metric);

  return {
    dates,
    values,
    finalValues,
    ranges,
    goals: read(isGoalOn ? goal.valueOf : undefined),
    seconds: read(second?.valueOf),
    isUnusual: finalValues.map((value, index) => {
      const side = sideOf(value, ranges[index] ?? null);

      return side !== null && side === watchFor;
    }),
  };
};
