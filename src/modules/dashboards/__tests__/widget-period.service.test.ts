import { expect, it } from 'vitest';

import type { Widget } from '../types/widget.types.ts';
import { movePeriod, resolvePeriod } from '../services/widget-period.service.ts';

// A Thursday.
const TODAY = '2026-12-31';

it.each<[Widget['period'], string | null, object]>([
  ['today', null, { first: TODAY, last: TODAY, length: 'today', dates: 'Dec 31', part: null }],
  [7, null, { first: '2026-12-25', last: TODAY, length: 7, dates: 'Dec 25 – Dec 31' }],
  [7, '2026-11-10', { first: '2026-11-04', last: '2026-11-10', part: null }],
  // This week belongs to two years, and other countries give it another number.
  [
    'week',
    null,
    {
      first: '2026-12-28',
      last: TODAY,
      length: 4,
      dates: 'Dec 28 – Jan 3, 2027',
      part: '4 of 7 days',
    },
  ],
  ['week', '2026-12-27', { first: '2026-12-21', last: '2026-12-27', length: 7, part: null }],
  ['month', '2026-02-10', { first: '2026-02-01', last: '2026-02-28', length: 28, part: null }],
  ['month', '2024-02-10', { last: '2024-02-29', dates: 'Feb 1 – Feb 29, 2024' }],
  ['year', null, { first: '2026-01-01', last: TODAY, length: 365, part: null }],
  // Notes made in advance, with days that haven't come yet.
  [7, '2027-01-03', { first: '2026-12-28', last: TODAY, length: 4, part: '4 of 7 days' }],
  ['today', '2027-01-03', { first: '2027-01-03', last: '2027-01-03', length: 'today', part: null }],
  ['week', '2027-01-05', { first: '2027-01-04', last: '2027-01-04', part: '1 of 7 days' }],
])('knows the days of %s with the date %s', (period, day, expected) => {
  expect(resolvePeriod({ period, day }, TODAY)).toMatchObject(expected);
});

it.each<{ period: Widget['period']; day: string; step: 1 | -1; expected: string }>([
  { period: 'today', day: TODAY, step: -1, expected: '2026-12-30' },
  { period: 30, day: TODAY, step: -1, expected: '2026-12-01' },
  { period: 'week', day: TODAY, step: -1, expected: '2026-12-24' },
  { period: 'month', day: TODAY, step: -1, expected: '2026-11-30' },
  { period: 'month', day: '2026-01-31', step: 1, expected: '2026-02-28' },
  { period: 'month', day: '2026-03-31', step: -1, expected: '2026-02-28' },
  { period: 'year', day: TODAY, step: -1, expected: '2025-12-31' },
  // Never after today.
  { period: 'week', day: '2026-12-28', step: 1, expected: TODAY },
])('moves $period from $day by $step', ({ period, day, step, expected }) => {
  expect(movePeriod({ period, day }, step, TODAY)).toBe(expected);
});
