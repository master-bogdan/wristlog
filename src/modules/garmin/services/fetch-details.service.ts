import type { CalendarDay } from '#common';
import type { MetricId } from '#modules/metrics';

import { DAY_DATASETS, WORKOUTS_NAME } from '../constants/datasets.constants.ts';
import type { DatasetId, FetchedDay, RawResponses } from '../types/raw-responses.types.ts';
import {
  GarminFormatError,
  GarminLimitError,
  GarminStatusError,
  type ReadGarmin,
  reasonFor,
} from './garmin-connection.service.ts';

type DetailsInput = {
  day: CalendarDay;
  metrics: readonly MetricId[];
  /** What is already saved for this day. */
  saved: RawResponses;
};

/** The IDs of the activities, or of the workouts that belong to them. */
export const activityIds = (list: unknown): number[] =>
  (Array.isArray(list) ? list : []).flatMap((entry: unknown) => {
    const hasId = typeof entry === 'object' && entry !== null && 'activityId' in entry;

    return hasId && typeof entry.activityId === 'number' ? [entry.activityId] : [];
  });

/** Reads what Garmin gives only for one day or one activity at a time. */
export const createDetailsReader = (
  read: ReadGarmin,
  today: CalendarDay,
): ((input: DetailsInput) => Promise<FetchedDay>) => {
  /** Data the person has no access to. It isn't asked for again in this sync. */
  const refused = new Map<DatasetId, string>();

  const readObject = async (path: string): Promise<object | null> => {
    const answer = await read(path);

    if (typeof answer !== 'object') {
      throw new GarminFormatError('not a list or an object');
    }

    return answer;
  };

  return async ({ day, metrics, saved }) => {
    const responses: RawResponses = {};
    const failed: string[] = [];

    /** Notes a failure instead of throwing, so the rest can still be read. */
    const attempt = async (name: string, job: () => Promise<void>): Promise<unknown> => {
      try {
        await job();

        return null;
      } catch (error) {
        if (error instanceof GarminLimitError) {
          throw error;
        }

        failed.push(`${name} (${reasonFor(error)})`);

        return error;
      }
    };

    for (const { id, name, metric, path } of DAY_DATASETS) {
      const url = metrics.includes(metric) ? path(day, today) : null;
      const refusal = refused.get(id);

      if (url !== null && refusal !== undefined) {
        failed.push(refusal);
      } else if (url !== null) {
        const error = await attempt(name, async () => {
          const answer = await readObject(url);

          if (answer) {
            responses[id] = answer;
          }
        });

        if (error instanceof GarminStatusError && error.status === 403) {
          refused.set(id, `${name} (${reasonFor(error)})`);
        }
      }
    }

    if (metrics.includes('workouts')) {
      const earlier: unknown[] = Array.isArray(saved.workouts) ? saved.workouts : [];
      const workouts = [...earlier];
      // What was done in an activity doesn't change, so each is asked for only once.
      const known = activityIds(earlier);

      for (const activityId of activityIds(saved.activities)) {
        if (!known.includes(activityId)) {
          await attempt(WORKOUTS_NAME, async () => {
            const answer = await readObject(`/activity-service/activity/${activityId}/workouts`);
            workouts.push({ activityId, workouts: answer ?? [] });
          });
        }
      }

      responses.workouts = workouts;
    }

    return { responses, failed };
  };
};
