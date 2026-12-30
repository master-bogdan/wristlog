import { expect, it } from 'vitest';

import { fetchDays } from '../services/fetch-days.service.ts';

it('reads every page of activities', async () => {
  const all = Array.from({ length: 230 }, (_, activityId) => ({
    activityId,
    startTimeLocal: '2026-12-29 08:00:00',
  }));
  const read = (path: string): Promise<unknown> => {
    const { searchParams } = new URL(path, 'https://garmin.test');
    const start = Number(searchParams.get('start'));

    return Promise.resolve(all.slice(start, start + Number(searchParams.get('limit'))));
  };

  const { days } = await fetchDays({
    read,
    metrics: ['activities'],
    range: { from: '2026-12-29', to: '2026-12-29' },
  });

  expect(days.get('2026-12-29')?.activities).toEqual(all);
});
