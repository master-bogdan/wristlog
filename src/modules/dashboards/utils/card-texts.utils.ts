import type { CardDefinition } from '../types/card.types.ts';

type Format = Pick<CardDefinition, 'format' | 'suffix'>;

export const showValue = ({ format, suffix }: Format, value: number | null): string =>
  value === null ? '–' : `${format(value)}${suffix}`;

export const showRange = (
  { format, suffix }: Format,
  { low, high }: { low: number; high: number },
): string => `${format(low)}–${format(high)}${suffix}`;
