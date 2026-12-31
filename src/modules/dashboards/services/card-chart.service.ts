import { addDays } from '#common';

import type { CardDefinition, ValueOf } from '../types/card.types.ts';
import type { ChartModel, Series, Values } from '../types/chart.types.ts';
import { averageOf, knownOf, totalOf } from '../utils/numbers.utils.ts';
import { DAYS_PER_WEEK, weekOf } from '../utils/weeks.utils.ts';
import type { CardHistory, CardsInput } from './card-history.service.ts';

const SMALL_CHART_DAYS = 14;
/** Two weeks of a value that rarely changes would often be empty. */
const OCCASIONAL_CHART_DAYS = 90;

const isAnyKnown = (values: Values): boolean => values.some((value) => value !== null);

export const chartOf = (
  definition: CardDefinition,
  history: CardHistory,
  { days, lastDay, period }: CardsInput,
): ChartModel => {
  const { form, unit, format, suffix, parts, lowestOf, range, goal } = definition;
  const { isWeekly: countsWeeks = false, isOccasional = false, isTotal = false } = definition;
  const isSmall = period === 'today';
  const smallDays = isOccasional ? OCCASIONAL_CHART_DAYS : SMALL_CHART_DAYS;
  const firstDay = addDays(lastDay, 1 - (isSmall ? smallDays : period));
  const isWeekly = countsWeeks && !isSmall && period > DAYS_PER_WEEK;
  // Whole weeks, so the first bar is not cut off.
  const start = history.dates.indexOf(isWeekly ? weekOf(firstDay) : firstDay);
  const shownDays = history.dates.slice(start);
  const dates = isWeekly ? [...new Set(shownDays.map(weekOf))] : shownDays;

  const inWeek = (values: Values, week: string): Values =>
    values.filter((_, index) => weekOf(shownDays[index] ?? '') === week);
  const read = (valueOf: ValueOf): Values => {
    const values = shownDays.map((date) => {
      const day = days[date];

      return day ? valueOf(day) : null;
    });

    return isWeekly ? dates.map((week) => totalOf(inWeek(values, week))) : values;
  };

  const isPlain = !parts && !countsWeeks && !isOccasional && !isTotal;
  const average = shownDays.map((_, index) => {
    const end = start + index + 1;

    return averageOf(history.finalValues.slice(Math.max(0, end - DAYS_PER_WEEK), end));
  });
  const single: Series = {
    name: lowestOf ? 'Highest' : `Each ${isWeekly ? 'week' : 'day'}`,
    color: isPlain && !isSmall ? 'pale' : 'blue',
    values: read(definition.valueOf),
  };
  const lowest: Series[] = lowestOf
    ? [{ name: 'Lowest', color: single.color, values: read(lowestOf) }]
    : [];
  const stacked = parts
    ?.map(({ name, color, valueOf }) => ({ name, color, values: read(valueOf) }))
    .filter(({ values }) => values.some(Boolean));

  const ranges = history.ranges.slice(start);
  const goals = history.goals.slice(start);
  const goalValues = isWeekly
    ? dates.map((week) => knownOf(inWeek(goals, week)).at(-1) ?? null)
    : goals;
  // A goal for a week says nothing about a single day.
  const hasGoal = goal !== undefined && countsWeeks === isWeekly && isAnyKnown(goalValues);
  const marks = shownDays.map((_, index) =>
    history.isUnusual[start + index] ? (history.values[start + index] ?? null) : null,
  );

  return {
    unit,
    form,
    dates,
    isWeekly,
    isSmall,
    isJoined: isOccasional,
    series: stacked ?? [...lowest, single],
    ...(isPlain && !isSmall ? { average } : {}),
    ...(range && ranges.some((known) => known !== null)
      ? {
          band: {
            name: range === 'last 60 days' ? 'Your usual range' : 'Your usual range, from Garmin',
            low: ranges.map((known) => known?.low ?? null),
            high: ranges.map((known) => known?.high ?? null),
          },
        }
      : {}),
    ...(hasGoal ? { goal: { name: goal.name, values: goalValues } } : {}),
    ...(isAnyKnown(marks) ? { marks } : {}),
    format: (value) => `${format(value)}${suffix}`,
  };
};
