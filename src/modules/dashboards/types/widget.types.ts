import type { CalendarDay } from '#common';

import type { CardModel, Highlight } from './card.types.ts';
import type { SeriesColor, Values } from './chart.types.ts';

export type WidgetKind = 'card' | 'own card' | 'workouts' | 'worth a look' | 'what changed';
export type WidgetPeriod = 'today' | 7 | 30 | 90 | 'week' | 'month' | 'year';

/** What a widget shows. Every kind uses only some of these. */
export type Widget = {
  kind: WidgetKind;
  /** A ready-made card. */
  cardId: string;
  /** The name of a person's own card. */
  title: string;
  /** What a person's own card shows. */
  values: string[];
  hasCharts: boolean;
  /** Null shows the workouts of all sports. */
  sport: string | null;
  period: WidgetPeriod;
  /** A day in the period of a static widget. Null is dynamic: the period moves with today. */
  day: CalendarDay | null;
};

/** One value on a person's own card. */
export type ValueTile = {
  id: string;
  title: string;
  value: string;
  note: string;
  isUnwanted: boolean;
  isBars: boolean;
  history: Values;
};

export type HighlightEntry = Highlight & { id: string; name: string };

type Workout = {
  key: string;
  day: string;
  name: string;
  color: SeriesColor;
  time: string;
  distance: string;
  heartRate: string;
};
type SportTotal = {
  name: string;
  color: SeriesColor;
  count: number;
  time: string;
  distance: string;
};
export type Workouts = { sports: SportTotal[]; list: Workout[] };

export type WidgetContent =
  | { kind: 'card'; card: CardModel }
  | { kind: 'values'; tiles: ValueTile[] }
  | { kind: 'workouts'; workouts: Workouts }
  | { kind: 'highlights'; entries: HighlightEntry[]; hint: string };

export type WidgetModel = {
  title: string;
  isStatic: boolean;
  /** Such as "Last 7 days", or the dates of a static widget. */
  when: string;
  /** The dates, also of a dynamic widget. */
  dates: string;
  content: WidgetContent;
};
