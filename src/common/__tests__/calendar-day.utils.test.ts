import { expect, it } from 'vitest';

import { addDays, daysIn } from '../utils/calendar-day.utils.ts';

it('moves across months, years and leap days', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
});

it('lists both ends of a range', () => {
  expect(daysIn({ from: '2026-12-30', to: '2027-01-01' })).toEqual([
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
  ]);
});
