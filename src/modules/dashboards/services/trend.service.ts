import type { CardDefinition } from '../types/card.types.ts';
import type { Values } from '../types/chart.types.ts';
import { averageOf, knownOf, totalOf } from '../utils/numbers.utils.ts';

type Trend = {
  before: number;
  now: number;
  /** False when the change is no bigger than the usual ups and downs. */
  isNotable: boolean;
};

/** Values such as weight are rare, so a few are enough. */
const FEWEST_OCCASIONAL_VALUES = 2;
/** A day or two on each side say nothing about an average. */
const FEWEST_DAYS_COMPARED = 3;
/** Rest days are zero, so weekly totals are compared with each other and not with single days. */
const NOTABLE_SHARE_OF_WEEK = 0.2;

/** How much values usually differ from their average. */
const spreadOf = (values: number[], average: number): number =>
  Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / values.length);

/** Compares a period with the same number of days before it. Null when too little is known. */
export const trendOf = (
  { isWeekly, isOccasional }: CardDefinition,
  values: Values,
  period: number,
): Trend | null => {
  const now = values.slice(-period);
  const before = values.slice(-2 * period, -period);
  const averageNow = averageOf(now);
  const averageBefore = averageOf(before);
  const fewest = isOccasional
    ? FEWEST_OCCASIONAL_VALUES
    : Math.max(FEWEST_DAYS_COMPARED, period / 2);
  const isEnough = [now, before].every((part) => knownOf(part).length >= fewest);

  const isComparable = isEnough && averageNow !== null && averageBefore !== null;

  if (!isComparable) {
    return null;
  }

  const smallest = isWeekly
    ? averageBefore * NOTABLE_SHARE_OF_WEEK
    : spreadOf(knownOf(before), averageBefore) / 2;

  return {
    before: averageBefore,
    now: averageNow,
    isNotable: Math.abs(averageNow - averageBefore) > smallest,
  };
};

/** What the days before a period add up to. Null when most of them are unknown. */
export const totalBefore = (values: Values, period: number): number | null => {
  const before = values.slice(-2 * period, -period);

  return knownOf(before).length < period / 2 ? null : totalOf(before);
};
