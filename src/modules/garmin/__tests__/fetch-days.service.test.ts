import { describe, expect, it } from 'vitest';

import { addDays, type CalendarDay, daysIn } from '#common';

import { createDaysReader } from '../services/fetch-days.service.ts';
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

  const days = await createDaysReader(read)({
    metrics: ['activities'],
    range: { from: '2026-12-29', to: '2026-12-29' },
  });

  expect(days.get('2026-12-29')?.responses.activities).toEqual(all);
});

describe('pages of activities', () => {
  const readActivities = async (answer: (start: number) => unknown): Promise<unknown> => {
    let requests = 0;
    const read = (path: string): Promise<unknown> => {
      requests += 1;

      if (requests > 10) {
        throw new Error('This would never end.');
      }

      return Promise.resolve(
        answer(Number(new URL(path, 'https://garmin.test').searchParams.get('start'))),
      );
    };
    const days = await createDaysReader(read)({
      metrics: ['activities'],
      range: { from: '2026-12-29', to: '2026-12-29' },
    });

    return days.get('2026-12-29');
  };
  const list = (from: number, count: number): object[] =>
    Array.from({ length: count }, (_, index) => ({
      activityId: from + index,
      startTimeLocal: '2026-12-29 08:00:00',
    }));

  it('stops when Garmin sends the same page again and again', async () => {
    expect(await readActivities(() => list(0, 100))).toEqual({
      responses: {},
      failed: ['activities (unexpected answer: the same page twice)'],
    });
  });

  it('reads on after a full page with an activity without a date', async () => {
    const all = [...list(0, 99), { activityId: 99 }, ...list(100, 50)];
    const day = await readActivities((start) => all.slice(start, start + 100));

    expect(day).toMatchObject({ responses: { activities: { length: 149 } }, failed: [] });
  });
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
    const days = [...(await createDaysReader(read)({ metrics: ['sleep'], range: RANGE }))];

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

describe('reading ahead', () => {
  /** Ranges of 28 days, newest first, like a sync asks for them. */
  const RANGES = Array.from({ length: 13 }, (_, index) => ({
    from: addDays('2026-12-30', -28 * index - 27),
    to: addDays('2026-12-30', -28 * index),
  }));

  const readYear = async (
    longestAnswered: number,
  ): Promise<{ missing: CalendarDay[]; requests: number }> => {
    let requests = 0;
    const readDays = createDaysReader(async (path) => {
      const [from = '', to = ''] = path.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
      const days = daysIn({ from, to });
      requests += 1;

      if (days.length > longestAnswered) {
        throw new GarminStatusError(400);
      }

      return await Promise.resolve(days.map((calendarDate) => ({ calendarDate })));
    });
    const missing: CalendarDay[] = [];

    for (const range of RANGES) {
      const days = await readDays({ metrics: ['sleep'], range, oldest: '2026-01-01' });
      missing.push(...[...days].flatMap(([day, { responses }]) => (responses.sleep ? [] : [day])));
    }

    return { missing, requests };
  };

  it('leaves no day out and needs fewer requests', async () => {
    expect(await readYear(31)).toEqual({ missing: [], requests: 12 });
  });

  it('still has every day when a range overlaps with an earlier one', async () => {
    const readDays = createDaysReader(async (path) => {
      const [from = '', to = ''] = path.match(/\d{4}-\d{2}-\d{2}/g) ?? [];

      return await Promise.resolve(daysIn({ from, to }).map((calendarDate) => ({ calendarDate })));
    });
    const read = async (from: CalendarDay, to: CalendarDay): Promise<CalendarDay[]> => {
      const range = { from, to };
      const days = await readDays({ metrics: ['sleep'], range, oldest: '2026-01-01' });

      return [...days].flatMap(([day, { responses }]) => (responses.sleep ? [] : [day]));
    };

    await read('2026-12-03', '2026-12-30');
    await read('2026-11-05', '2026-12-02');
    // A metric that was turned on in the meantime makes the sync ask for these days again.
    expect(await read('2026-11-04', '2026-12-01')).toEqual([]);
  });

  it('does not believe that a long period is empty when a short one is not', async () => {
    const readDays = createDaysReader(async (path) => {
      const [from = '', to = ''] = path.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
      const days = daysIn({ from, to });

      return await Promise.resolve(
        days.length > 28 ? null : days.map((calendarDate) => ({ calendarDate })),
      );
    });
    const days = await readDays({ metrics: ['sleep'], range: RANGE, oldest: '2026-01-01' });

    expect([...days.values()].filter(({ responses }) => responses.sleep)).toHaveLength(28);
  });

  it('leaves no day out when Garmin refuses a long period', async () => {
    expect(await readYear(28)).toEqual({ missing: [], requests: 14 });
  });
});
