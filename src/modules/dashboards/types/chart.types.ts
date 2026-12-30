import type { CalendarDay } from '#common';
import type { DailyValues, MetricId } from '#modules/metrics';

/** How many days a dashboard shows. */
export type Period = 7 | 30 | 90;
export type Units = 'metric' | 'imperial';
export type DaysByDate = Record<CalendarDay, DailyValues>;

/** Null is a missing value. It is drawn as a gap, never as zero. */
export type Values = (number | null)[];
/** Named by hue, so that a series keeps its color in every chart. See styles.css. */
export type SeriesColor = 'blue' | 'orange' | 'aqua' | 'violet' | 'gray';
export type Series = { name: string; color: SeriesColor; values: Values };

export type ChartModel = {
  title: string;
  /** What the numbers on the axis are, such as "Hours". */
  unit: string;
  /** Bars of several series are stacked. A range bar goes from the first series to the second. */
  form: 'line' | 'bars' | 'ranges';
  /** The day of each point, or the Monday of each week. */
  dates: CalendarDay[];
  isWeekly: boolean;
  series: Series[];
  /** A normal range, drawn behind the line. */
  band?: { name: string; low: Values; high: Values };
  /** The few numbers to read first. */
  headlines: { label: string; value: string }[];
  format: (value: number) => string;
};

export type ChartsInput = {
  days: DaysByDate;
  today: CalendarDay;
  period: Period;
  metrics: readonly MetricId[];
  units: Units;
};
