import type { CardDefinition, CardModel, Highlight } from '../types/card.types.ts';
import { showRange, showValue } from '../utils/card-texts.utils.ts';
import { formatDay, formatWhole } from '../utils/formats.utils.ts';
import { totalOf } from '../utils/numbers.utils.ts';
import { DAYS_PER_WEEK } from '../utils/weeks.utils.ts';
import type { CardHistory } from './card-history.service.ts';
import { sideOf } from './usual-range.service.ts';

type Current = { label: string; value: number | null };

/** One odd day happens to everyone, so it takes two in a row. */
const FEWEST_UNUSUAL_DAYS = 2;

const currentOf = (
  { isWeekly, isOccasional, changesDuringDay }: CardDefinition,
  { dates, values, isLastDayOver }: CardHistory,
): Current => {
  const lastDay = formatDay(dates.at(-1) ?? '');

  if (isWeekly) {
    return {
      label: isLastDayOver ? `7 days up to ${lastDay}` : 'Last 7 days',
      value: totalOf(values.slice(-DAYS_PER_WEEK)),
    };
  }

  if (isOccasional) {
    const last = values.findLastIndex((value) => value !== null);
    const date = dates[last];

    return { label: date ? `Latest, ${formatDay(date)}` : 'Latest', value: values[last] ?? null };
  }

  const value = values.at(-1) ?? null;

  if (isLastDayOver) {
    return { label: lastDay, value };
  }

  return { label: changesDuringDay ? 'So far today' : 'Today', value };
};

/** Compares the number with the goal or the usual range. */
const noteOf = (
  definition: CardDefinition,
  { goals, ranges, isLastDayOver }: CardHistory,
  value: number | null,
): CardModel['note'] => {
  const { goal, watchFor, changesDuringDay } = definition;
  const target = goals.at(-1) ?? null;
  const range = ranges.at(-1) ?? null;

  if (value === null) {
    return {
      text: isLastDayOver ? 'No value for this day' : 'No value for today yet',
      isUnwanted: false,
    };
  }

  if (goal && target !== null) {
    const isReached = value >= target;
    const text = isReached
      ? `✓ Reached your ${goal.name} of ${showValue(definition, target)}`
      : `${showValue(definition, target - value)} under your ${goal.name} of ${showValue(definition, target)}`;

    return { text, isUnwanted: false };
  }

  if (range === null) {
    return undefined;
  }

  const usual = showRange(definition, range);

  if (changesDuringDay && !isLastDayOver) {
    return { text: `Usually ${usual} for a whole day`, isUnwanted: false };
  }

  const side = sideOf(value, range);

  if (side === null) {
    return { text: `✓ In your usual ${usual}`, isUnwanted: false };
  }

  return {
    text: `${side === 'high' ? '▲ Above' : '▼ Below'} your usual ${usual}`,
    isUnwanted: side === watchFor,
  };
};

/** Unusual days in a row that end today, or yesterday when today has no final value. */
const streakOf = (
  definition: CardDefinition,
  { finalValues, ranges, isUnusual }: CardHistory,
): Highlight | null => {
  const isTodayFinal = finalValues.at(-1) !== null;
  const last = finalValues.length - (isTodayFinal ? 1 : 2);
  const daysInARow = last - isUnusual.slice(0, last + 1).lastIndexOf(false);
  const range = ranges[last] ?? null;

  if (daysInARow < FEWEST_UNUSUAL_DAYS || range === null) {
    return null;
  }

  const isHigh = definition.watchFor === 'high';
  const value = `${showValue(definition, finalValues[last] ?? null)}${isTodayFinal ? '' : ' yesterday'}`;
  const side = isHigh ? 'above' : 'below';

  return {
    text: `${value}, ${side} your usual ${showRange(definition, range)}, ${daysInARow} days in a row`,
    direction: isHigh ? 'up' : 'down',
    isUnwanted: true,
  };
};

export const todayCard = (
  definition: CardDefinition,
  history: CardHistory,
): Pick<CardModel, 'figures' | 'note' | 'highlight'> => {
  const { label, value } = currentOf(definition, history);
  const second = history.seconds.at(-1) ?? null;
  const note = noteOf(definition, history, value);

  return {
    figures: [
      { label, value: showValue(definition, value) },
      ...(definition.second && second !== null
        ? [{ label: definition.second.label, value: formatWhole(second) }]
        : []),
    ],
    ...(note ? { note } : {}),
    highlight: streakOf(definition, history),
  };
};
