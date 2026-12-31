import type { Values } from '../types/chart.types.ts';
import { knownOf } from '../utils/numbers.utils.ts';

export type Range = { low: number; high: number };

export const DAYS_BEFORE = 60;
/** With fewer days, almost everything would look unusual. */
export const FEWEST_DAYS = 20;
const SHARE_LEFT_OUT = 0.1;

/** Where the 60 days before a day were, without their highest and lowest 10%. */
export const usualRange = (values: Values, index: number): Range | null => {
  const before = knownOf(values.slice(Math.max(0, index - DAYS_BEFORE), index)).sort(
    (first, second) => first - second,
  );
  const leftOut = Math.floor(before.length * SHARE_LEFT_OUT);
  const low = before.at(leftOut);
  const high = before.at(-1 - leftOut);
  const isKnown = before.length >= FEWEST_DAYS && low !== undefined && high !== undefined;

  return isKnown ? { low, high } : null;
};

/** On which side of its range a value is, or null when it is inside or unknown. */
export const sideOf = (value: number | null, range: Range | null): 'high' | 'low' | null => {
  if (value === null || range === null) {
    return null;
  }

  if (value > range.high) {
    return 'high';
  }

  return value < range.low ? 'low' : null;
};
