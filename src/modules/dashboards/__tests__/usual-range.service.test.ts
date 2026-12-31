import { expect, it } from 'vitest';

import { sideOf, usualRange } from '../services/usual-range.service.ts';

const oneTo = (count: number): number[] => Array.from({ length: count }, (_, index) => index + 1);

it('leaves out the highest and lowest 10% of the 60 days before', () => {
  // The first 40 days are too long ago, and the day itself doesn't count.
  const values = [...oneTo(40).map(() => 1000), ...oneTo(60), 5000];

  expect(usualRange(values, 100)).toEqual({ low: 7, high: 54 });
});

it('knows no usual range with fewer than 20 values', () => {
  const nineteen = [...oneTo(19), null, null];

  expect(usualRange(nineteen, 21)).toBeNull();
  expect(usualRange([...nineteen, 20], 22)).not.toBeNull();
});

it('counts the ends of the range as usual', () => {
  const range = { low: 50, high: 60 };

  expect([49, 50, 60, 61, null].map((value) => sideOf(value, range))).toEqual([
    'low',
    null,
    null,
    'high',
    null,
  ]);
  expect(sideOf(100, null)).toBeNull();
});
