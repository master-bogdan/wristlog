import { addDays, type CalendarDay } from '#common';
import { toDailyValues } from '#modules/garmin';
import type { MetricId } from '#modules/metrics';
import type { RawDay } from '#modules/storage';

import { REFRESHED_DAYS } from '../constants/sync.constants.ts';

type DayCheck = { saved: RawDay; metrics: readonly MetricId[]; today: CalendarDay };

/** False when a day has to be imported again: too early, without a metric or with a failure. */
export const isComplete = ({ saved, metrics, today }: DayCheck): boolean => {
  const { importedOn = '', failed = [] } = saved;
  const isFinal = importedOn >= addDays(saved.day, REFRESHED_DAYS - 1);
  const hasMetrics = metrics.every((metric) => saved.metrics.includes(metric));
  // What failed today is tried again tomorrow, so it can't hold up every sync.
  const isRetryDue = failed.length > 0 && importedOn !== today;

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
