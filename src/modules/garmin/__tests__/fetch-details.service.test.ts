import { expect, it } from 'vitest';

import { createDetailsReader } from '../services/fetch-details.service.ts';
import { GarminLimitError, GarminStatusError } from '../services/garmin-connection.service.ts';

const TODAY = '2026-12-30';

it('stops asking for data Garmin refuses, also on the next days', async () => {
  const paths: string[] = [];
  const readDetails = createDetailsReader((path) => {
    paths.push(path);

    return Promise.reject(new GarminStatusError(403));
  }, TODAY);
  const metrics = ['menstrualCycle'] as const;

  const first = await readDetails({ day: '2026-12-29', metrics, saved: {} });
  const second = await readDetails({ day: '2026-12-28', metrics, saved: {} });

  expect(paths).toHaveLength(1);
  expect([first.failed, second.failed]).toEqual([
    ['menstrual cycle (HTTP 403)'],
    ['menstrual cycle (HTTP 403)'],
  ]);
});

it('asks for the workouts of an activity once, and still reads the others when one fails', async () => {
  const paths: string[] = [];
  const read = async (path: string): Promise<unknown> => {
    paths.push(path);

    if (path.includes('activity/2/')) {
      throw new GarminStatusError(403);
    }

    return await Promise.resolve([{ workoutName: 'Easy run' }]);
  };
  const { responses, failed } = await createDetailsReader(
    read,
    TODAY,
  )({
    day: '2026-12-21',
    metrics: ['workouts'],
    saved: {
      activities: [{ activityId: 1 }, { activityId: 2 }, { activityId: 3 }],
      workouts: [{ activityId: 1, workouts: [] }],
    },
  });

  expect(paths).toHaveLength(2);
  expect(failed).toEqual(['workouts (HTTP 403)']);
  expect(responses.workouts).toEqual([
    { activityId: 1, workouts: [] },
    { activityId: 3, workouts: [{ workoutName: 'Easy run' }] },
  ]);
});

it('asks for the fitness age of past days once a week', async () => {
  const paths: string[] = [];
  const readDetails = createDetailsReader((path) => {
    paths.push(path.slice(-10));

    return Promise.resolve({ fitnessAge: 30 });
  }, TODAY);

  // 27 December 2026 is a Sunday.
  for (const day of [TODAY, '2026-12-29', '2026-12-28', '2026-12-27', '2026-12-26']) {
    await readDetails({ day, metrics: ['fitnessAge'], saved: {} });
  }

  expect(paths).toEqual([TODAY, '2026-12-27']);
});

it('passes on that Garmin limits requests', async () => {
  const readDetails = createDetailsReader(() => Promise.reject(new GarminLimitError()), TODAY);

  await expect(
    readDetails({ day: TODAY, metrics: ['fitnessAge'], saved: {} }),
  ).rejects.toBeInstanceOf(GarminLimitError);
});
