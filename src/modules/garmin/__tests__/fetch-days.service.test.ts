import { describe, expect, it } from 'vitest';

import { type CalendarDay, daysIn } from '#common';

import { fetchDays } from '../services/fetch-days.service.ts';
import { GarminSilenceError, GarminStatusError } from '../services/garmin-connection.service.ts';

const RANGE = { from: '2026-12-03', to: '2026-12-30' };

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

  const days = await fetchDays({
    read,
    metrics: ['activities'],
    range: { from: '2026-12-29', to: '2026-12-29' },
    today: '2026-12-30',
  });

  expect(days.get('2026-12-29')?.responses.activities).toEqual(all);
});

describe('when sleep fails', () => {
  type Answer = (days: CalendarDay[]) => unknown;

  /** Reads 28 nights. `answer` gets the days of each request and returns or throws. */
  const readNights = async (
    answer: Answer,
  ): Promise<{ failed: string[]; saved: number; requests: number }> => {
    let requests = 0;
    const read = async (path: string): Promise<unknown> => {
      const [from = '', to = ''] = path.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
      requests += 1;

      return await Promise.resolve(answer(daysIn({ from, to })));
    };
    const days = [
      ...(await fetchDays({ read, metrics: ['sleep'], range: RANGE, today: RANGE.to })),
    ];

    return {
      failed: days.flatMap(([day, { failed }]) => failed.map((problem) => `${day} ${problem}`)),
      saved: days.filter(([, { responses }]) => responses.sleep).length,
      requests,
    };
  };
  const nights = (days: CalendarDay[]): object[] => days.map((calendarDate) => ({ calendarDate }));

  it('loses only the nights Garmin fails on', async () => {
    const bad = ['2026-12-05', '2026-12-20'];
    const result = await readNights((days) => {
      if (days.some((day) => bad.includes(day))) {
        throw new GarminStatusError(500);
      }

      return nights(days);
    });

    expect(result).toMatchObject({
      failed: ['2026-12-05 sleep (HTTP 500)', '2026-12-20 sleep (HTTP 500)'],
      saved: 26,
    });
  });

  it.each([null, undefined, 20_261_203])('skips a night with the date %j', async (calendarDate) => {
    const result = await readNights((days) => [...nights(days.slice(1)), { calendarDate }]);

    expect(result).toEqual({ failed: [], saved: 27, requests: 1 });
  });

  it.each([
    ['a refusal', new GarminStatusError(403), 'sleep (HTTP 403)'],
    ['no answer', new GarminSilenceError(), 'sleep (no answer)'],
    [
      'an answer that is not JSON',
      new SyntaxError('"secret" is not JSON'),
      'sleep (unexpected answer: not JSON)',
    ],
  ])('asks once and gives the reason after %s', async (_name, error, reason) => {
    const { failed, requests } = await readNights(() => {
      throw error;
    });

    expect(requests).toBe(1);
    expect(new Set(failed.map((problem) => problem.slice(11)))).toEqual(new Set([reason]));
  });

  it('reports a changed format instead of saving nothing in silence', async () => {
    const { failed } = await readNights((days) => days.map((date) => ({ date })));

    expect(failed).toHaveLength(28);
    expect(failed[0]).toContain('sleep (unexpected answer: no dates)');
  });
});

it('stops asking day by day once Garmin refuses', async () => {
  const paths: string[] = [];
  const days = await fetchDays({
    read: (path) => {
      paths.push(path);

      return Promise.reject(new GarminStatusError(403));
    },
    metrics: ['menstrualCycle'],
    range: RANGE,
    today: RANGE.to,
  });

  expect(paths).toHaveLength(1);
  expect(days.get(RANGE.to)?.failed).toEqual(['menstrual cycle (HTTP 403)']);
});

it('still reads the other workouts when Garmin refuses one', async () => {
  const activities = [1, 2].map((activityId) => ({
    activityId,
    startTimeLocal: `2026-12-2${activityId} 08:00:00`,
  }));
  const read = async (path: string): Promise<unknown> => {
    if (path.includes('search')) {
      return await Promise.resolve(activities);
    }

    if (path.includes('activity/1/')) {
      throw new GarminStatusError(403);
    }

    return [{ workoutName: 'Easy run' }];
  };
  const days = await fetchDays({
    read,
    metrics: ['activities', 'workouts'],
    range: RANGE,
    today: RANGE.to,
  });

  expect(days.get('2026-12-21')?.failed).toEqual(['workouts (HTTP 403)']);
  expect(days.get('2026-12-22')?.responses.workouts).toEqual([
    { activityId: 2, workouts: [{ workoutName: 'Easy run' }] },
  ]);
});
