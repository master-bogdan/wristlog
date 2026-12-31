import type { CalendarDay } from '#common';
import type { DailyValues, MetricId } from '#modules/metrics';

import type { ChartModel, SeriesColor } from './chart.types.ts';

/** One day, or this many days up to the last one. */
export type Period = 'today' | number;
export type Units = 'metric' | 'imperial';
export type DaysByDate = Record<CalendarDay, DailyValues>;
export type ValueOf = (day: DailyValues) => number | null;

/** How to read and show one metric. Everything on a card is worked out from this. */
export type CardDefinition = {
  /** Saved in the settings. Changing one removes the card from people's dashboards. */
  id: string;
  metric: MetricId;
  title: string;
  unit: string;
  form: ChartModel['form'];
  valueOf: ValueOf;
  format: (value: number) => string;
  /** Follows a formatted value, such as " bpm". */
  suffix: string;
  /** The parts of a stacked bar. */
  parts?: { name: string; color: SeriesColor; valueOf: ValueOf }[];
  /** The lower end of a range bar. */
  lowestOf?: ValueOf;
  /** A second number to show, such as the sleep score. */
  second?: { label: string; valueOf: ValueOf };
  /** Garmin's own range, or the person's last 60 days. */
  range?: { lowOf: ValueOf; highOf: ValueOf } | 'last 60 days';
  goal?: { name: string; metric: MetricId; valueOf: ValueOf };
  /** The direction that is worth a look. Without one, no change is good or bad. */
  watchFor?: 'high' | 'low';
  /** Today's value is not final, so it is not compared. */
  changesDuringDay?: boolean;
  /** Counted per week. */
  isWeekly?: boolean;
  /** Added up over a period instead of averaged. */
  isTotal?: boolean;
  /** Garmin has a new value only now and then. */
  isOccasional?: boolean;
};

export type Figure = { label: string; value: string; isUnwanted?: boolean };

/** An unusual value, or a change between two periods. */
export type Highlight = { text: string; direction: 'up' | 'down'; isUnwanted: boolean };

export type CardModel = {
  id: string;
  title: string;
  figures: Figure[];
  note?: { text: string; isUnwanted: boolean };
  /** How the average moved. Null for a single day and for a small change. */
  change: Highlight | null;
  /** False when nothing was ever saved for it, so it isn't offered. */
  hasData: boolean;
  chart: ChartModel;
};

export type SavedDashboard = { name: string; cards: string[] };
