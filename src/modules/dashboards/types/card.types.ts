import type { CalendarDay } from '#common';
import type { DailyValues, MetricId } from '#modules/metrics';

import type { ChartModel, SeriesColor } from './chart.types.ts';

/** What a dashboard shows: today, or this many days up to today. */
export type Period = 'today' | 7 | 30 | 90;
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
  /** Garmin has a new value only now and then. */
  isOccasional?: boolean;
};

export type Figure = { label: string; value: string; isUnwanted?: boolean };

/** Something worth a look, or a change between two periods. */
export type Highlight = { text: string; direction: 'up' | 'down'; isUnwanted: boolean };

export type CardModel = {
  id: string;
  title: string;
  figures: Figure[];
  note?: { text: string; isUnwanted: boolean };
  highlight: Highlight | null;
  /** False when nothing was ever saved for it, so it isn't offered. */
  hasData: boolean;
  chart: ChartModel;
};

export type SavedDashboard = { name: string; cards: string[] };
