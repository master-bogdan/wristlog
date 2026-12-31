import type { CalendarDay } from '#common';

/** Null is a missing value. It is drawn as a gap, never as zero. */
export type Values = (number | null)[];
/** Named by hue, so that a series keeps its color in every chart. See styles.css. */
export type SeriesColor = 'blue' | 'orange' | 'aqua' | 'violet' | 'gray' | 'pale';
export type Series = { name: string; color: SeriesColor; values: Values };

export type ChartModel = {
  /** What the numbers on the axis are, such as "Hours". */
  unit: string;
  /** Bars of several series are stacked. A range bar goes from the first series to the second. */
  form: 'line' | 'bars' | 'ranges';
  /** The day of each point, or the Monday of each week. */
  dates: CalendarDay[];
  isWeekly: boolean;
  /** Without axes, for a chart that only shows the direction. */
  isSmall: boolean;
  /** Joins values that are days apart, for metrics that change only now and then. */
  isJoined: boolean;
  series: Series[];
  /** The average of the 7 days up to each day. */
  average?: Values;
  /** The usual range, drawn behind the line. */
  band?: { name: string; low: Values; high: Values };
  goal?: { name: string; values: Values };
  /** Marks the values that are out of the usual range. */
  marks?: Values;
  format: (value: number) => string;
};
