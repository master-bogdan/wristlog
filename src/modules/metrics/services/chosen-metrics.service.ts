import { type MetricId, METRICS } from '../constants/metrics.constants.ts';

/** Only switches the person has touched. The others follow their default. */
type MetricChoices = Record<string, boolean>;

export const isMetricOn = (choices: MetricChoices, id: MetricId): boolean =>
  choices[id] ?? METRICS.some((metric) => metric.id === id && metric.isOnByDefault);

export const chosenMetrics = (choices: MetricChoices): MetricId[] =>
  METRICS.map(({ id }) => id).filter((id) => isMetricOn(choices, id));
