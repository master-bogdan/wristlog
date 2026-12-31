import { addDays, type CalendarDay } from '#common';
import { DETAIL_METRICS, isDetailProblem, toDailyValues } from '#modules/garmin';
import type { MetricId } from '#modules/metrics';
import type { RawDay } from '#modules/storage';

import { REFRESHED_DAYS } from '../constants/sync.constants.ts';

/** First everything that comes for many days at once, then the details of each day. */
export type Stage = 'days' | 'details';

type DayCheck = {
  saved: RawDay;
  stage: Stage;
  metrics: readonly MetricId[];
  today: CalendarDay;
};

/** False when a day has to be imported again: too early, without a metric or with a failure. */
export const isComplete = ({ saved, stage, metrics, today }: DayCheck): boolean => {
  const { importedOn = '' } = saved;
  // Read so late that Garmin doesn't change the day any more.
  const isFinal = importedOn >= addDays(saved.day, REFRESHED_DAYS - 1);
  const isDetails = stage === 'details';
  const hasMetrics = metrics
    .filter((metric) => DETAIL_METRICS.includes(metric) === isDetails)
    .every((metric) => saved.metrics.includes(metric));
  const hasProblem = saved.failed?.some((problem) => isDetailProblem(problem) === isDetails);
  // What failed today is tried again tomorrow, so it can't hold up every sync.
  const isRetryDue = hasProblem && importedOn !== today;

  return isFinal && hasMetrics && !isRetryDue;
};

/** Calories and zeros don't count: Garmin can send both for a day without a watch. */
export const hasData = (saved: RawDay): boolean =>
  Object.entries(toDailyValues(saved.responses, saved.metrics)).some(([name, value]) => {
    if (typeof value === 'number') {
      return value > 0 && !name.endsWith('Calories');
    }

    return Array.isArray(value) && value.length > 0;
  });
