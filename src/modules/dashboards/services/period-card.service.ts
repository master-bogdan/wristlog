import type { CardDefinition, CardModel, Figure } from '../types/card.types.ts';
import { showValue } from '../utils/card-texts.utils.ts';
import { formatWhole } from '../utils/formats.utils.ts';
import { averageOf, totalOf } from '../utils/numbers.utils.ts';
import { DAYS_PER_WEEK } from '../utils/weeks.utils.ts';
import type { CardHistory } from './card-history.service.ts';
import { totalBefore, trendOf } from './trend.service.ts';

/** How often the goal was reached, or how often the value was out of its usual range. */
const countFigures = (
  definition: CardDefinition,
  { finalValues, goals, ranges, isUnusual }: CardHistory,
  period: number,
): Figure[] => {
  const { goal, watchFor, isWeekly } = definition;
  const target = goals.at(-1) ?? null;

  if (goal && target !== null) {
    const compared = finalValues
      .map((value, index) => ({ value, target: goals[index] ?? null }))
      .slice(-period)
      .flatMap(({ value, target: aim }) => (value === null || aim === null ? [] : [value >= aim]));

    return isWeekly
      ? [{ label: 'Weekly goal', value: showValue(definition, target) }]
      : [
          {
            label: `Days you reached your ${goal.name}`,
            value: `${compared.filter(Boolean).length} of ${compared.length}`,
          },
        ];
  }

  const hasRange = watchFor && ranges.slice(-period).some((range) => range !== null);
  const label = watchFor === 'high' ? 'Days above your usual' : 'Days below your usual';

  return hasRange
    ? [{ label, value: String(isUnusual.slice(-period).filter(Boolean).length) }]
    : [];
};

const totalCard = (
  definition: CardDefinition,
  { values }: CardHistory,
  period: number,
): Pick<CardModel, 'figures' | 'change'> => {
  const before = totalBefore(values, period);

  return {
    figures: [
      { label: 'Total', value: showValue(definition, totalOf(values.slice(-period))) },
      ...(before === null
        ? []
        : [
            {
              label: period === 1 ? 'The day before' : `The ${period} days before`,
              value: showValue(definition, before),
            },
          ]),
    ],
    change: null,
  };
};

export const periodCard = (
  definition: CardDefinition,
  history: CardHistory,
  period: number,
): Pick<CardModel, 'figures' | 'change'> => {
  // The first days of a week can't stand for a whole one.
  const isPartOfWeek = definition.isWeekly && period < DAYS_PER_WEEK;

  if (definition.isTotal || isPartOfWeek) {
    return totalCard(definition, history, period);
  }

  const { isWeekly, watchFor, second } = definition;
  const perWeek = isWeekly ? DAYS_PER_WEEK : 1;
  const average =
    averageOf(history.finalValues.slice(-period)) ?? averageOf(history.values.slice(-period));
  const averageSecond = averageOf(history.seconds.slice(-period));
  const trend = trendOf(definition, history.finalValues, period);
  const show = (value: number): string => showValue(definition, value * perWeek);

  const figures: Figure[] = [
    {
      label: isWeekly ? 'Average per week' : 'Average',
      value: average === null ? '–' : show(average),
    },
    ...(second && averageSecond !== null
      ? [{ label: `Average ${second.label.toLowerCase()}`, value: formatWhole(averageSecond) }]
      : []),
  ];
  const counts = countFigures(definition, history, period);

  if (!trend) {
    return { figures: [...figures, ...counts], change: null };
  }

  const direction = trend.now > trend.before ? 'up' : 'down';
  const isUnwanted = watchFor === (direction === 'up' ? 'high' : 'low');
  const difference = show(Math.abs(trend.now - trend.before));
  const comparison: Figure = {
    label: `Compared with the ${period} days before`,
    value: trend.isNotable ? `${direction === 'up' ? '↗' : '↘'} ${difference}` : '→ About the same',
    isUnwanted: trend.isNotable && isUnwanted,
  };

  return {
    figures: [...figures, comparison, ...counts],
    change: trend.isNotable
      ? {
          text: `${show(trend.now)} ${isWeekly ? 'per week' : 'on average'}, ${difference} ${direction === 'up' ? 'more' : 'less'} than before`,
          direction,
          isUnwanted,
        }
      : null,
  };
};
