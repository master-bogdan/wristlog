import type { Values } from '../types/chart.types.ts';

export const knownOf = (values: Values): number[] => values.filter((value) => value !== null);

/** Null when nothing is known, so that "no data" never looks like zero. */
export const totalOf = (values: Values): number | null => {
  const known = knownOf(values);

  return known.length === 0 ? null : known.reduce((sum, value) => sum + value, 0);
};

export const averageOf = (values: Values): number | null => {
  const total = totalOf(values);

  return total === null ? null : total / knownOf(values).length;
};
