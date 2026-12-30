/** The list of metrics, their groups, what is on by default and the values they produce. */
export { type MetricId, METRICS } from './constants/metrics.constants.ts';
export { chosenMetrics, isMetricOn } from './services/chosen-metrics.service.ts';
export type { Activity, DailyValues } from './types/daily-values.types.ts';
