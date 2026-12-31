import { describe, expect, it } from 'vitest';

import { addDays } from '#common';
import { type DailyValues, METRICS } from '#modules/metrics';

import { valueDefinitions } from '../services/value-definitions.service.ts';
import { buildWidget, daysOf } from '../services/widget.service.ts';
import { NEW_WIDGET } from '../services/widget-text.service.ts';
import type { DaysByDate } from '../types/card.types.ts';
import type { Widget, WidgetContent, WidgetModel } from '../types/widget.types.ts';

// A Thursday.
const TODAY = '2026-12-31';
const ALL = METRICS.map(({ id }) => id);

const run = (name: string, distanceKm: number): DailyValues[string] => [
  { type: 'running', name, minutes: 30, distanceKm, averageHeartRate: 140 },
];
const daysAgo = (count: number, valuesOf: (ago: number) => DailyValues): DaysByDate =>
  Object.fromEntries(
    Array.from({ length: count }, (_, ago) => [addDays(TODAY, -ago), valuesOf(ago)]),
  );
const build = (
  changes: Partial<Widget>,
  days: DaysByDate,
  metrics: Parameters<typeof buildWidget>[0]['metrics'] = ALL,
): WidgetModel =>
  buildWidget({
    widget: { ...NEW_WIDGET, ...changes },
    today: TODAY,
    days,
    metrics,
    units: 'metric',
  });

const contentOf = <Kind extends WidgetContent['kind']>(
  { content }: WidgetModel,
  kind: Kind,
): Extract<WidgetContent, { kind: Kind }> => {
  const isKind = (one: WidgetContent): one is Extract<WidgetContent, { kind: Kind }> =>
    one.kind === kind;

  if (!isKind(content)) {
    throw new Error(`This widget shows ${content.kind}.`);
  }

  return content;
};

describe('dynamic and static', () => {
  it('says which days it shows', () => {
    expect(build({}, {})).toMatchObject({ isStatic: false, when: 'Last 7 days' });
    expect(build({ day: '2026-11-30', period: 'month' }, {})).toMatchObject({
      isStatic: true,
      when: 'Nov 1 – Nov 30',
    });
    expect(build({ period: 'week' }, {}).when).toBe('This week, 4 of 7 days');
  });

  it('shows the same days of a static widget a week later', () => {
    const days = daysAgo(100, (ago) => ({ stress: ago, sleepScore: 100 - ago }));
    const shown = (today: string, day: string | null): WidgetContent =>
      buildWidget({
        widget: { ...NEW_WIDGET, values: ['stress', 'sleepScore'], day },
        today,
        days,
        metrics: ALL,
        units: 'metric',
      }).content;

    expect(shown(TODAY, '2026-12-20')).toEqual(shown('2026-12-27', '2026-12-20'));
    expect(shown(TODAY, null)).not.toEqual(shown('2026-12-27', null));
  });

  it('asks for enough days to compare a year with the one before', () => {
    expect(daysOf({ ...NEW_WIDGET, period: 'year' }, TODAY)).toEqual({
      from: '2025-01-01',
      to: TODAY,
    });
  });
});

describe('your own card', () => {
  const days = daysAgo(14, (ago) => ({
    stress: ago < 7 ? 40 : 30 + (ago % 2),
    activities: ago === 1 || ago === 8 ? run('Run', ago === 1 ? 10 : 8) : [],
  }));

  it('shows averages, totals and how they changed', () => {
    const { tiles } = contentOf(
      build({ values: ['stress', 'Running distance', 'Running workouts'] }, days),
      'values',
    );

    expect(tiles.map(({ title, value, note }) => `${title}: ${value}, ${note}`)).toEqual([
      'Stress: 40, average · ↗ 9',
      'Running distance: 10 km, total · 8 km before',
      'Running workouts: 1, total · 1 before',
    ]);
    expect(tiles.map(({ isUnwanted, isBars }) => [isUnwanted, isBars])).toEqual([
      [true, false],
      [false, true],
      [false, true],
    ]);
  });

  it('shows one value like a card, with its own name', () => {
    const model = build({ values: ['Running distance'], title: 'Ignored' }, days);

    expect(model.title).toBe('Running distance');
    expect(contentOf(model, 'card').card.figures).toEqual([
      { label: 'Total', value: '10 km' },
      { label: 'The 7 days before', value: '8 km' },
    ]);
  });

  it('shows a dash for a missing value, never zero', () => {
    const { tiles } = contentOf(build({ values: ['stress', 'steps', 'Workouts'] }, {}), 'values');

    expect(tiles.map(({ value, note }) => `${value} ${note}`)).toEqual([
      '– no data',
      '– no data',
      '– no data',
    ]);
  });

  it('says which metric is off', () => {
    const { tiles } = contentOf(build({ values: ['stress', 'steps'] }, days, ['stress']), 'values');

    expect(tiles.map(({ value, note }) => `${value} ${note}`)[1]).toBe('– off in the settings');
    expect(() => build({ values: ['steps', 'floors'] }, days, ['stress'])).toThrow('off');
    expect(() => build({ values: [] }, days)).toThrow('Pick at least one value.');
  });

  it('can show every value for every period', () => {
    const periods: Widget['period'][] = ['today', 7, 30, 90, 'week', 'month', 'year'];

    for (const { id } of valueDefinitions(days, 'metric')) {
      for (const period of periods) {
        const { figures } = contentOf(build({ values: [id], period }, days), 'card').card;
        expect(JSON.stringify(figures)).not.toMatch(/NaN|Infinity|undefined/);
      }
    }
  });

  it('has a name of its own for every value, without a comma', () => {
    const titles = valueDefinitions(days, 'metric').map(({ title }) => title);

    expect(new Set(titles).size).toBe(titles.length);
    expect(titles.filter((title) => title.includes(','))).toEqual([]);
  });
});

describe('the first days of a week', () => {
  // 28 December is a Monday.
  const onMonday = (changes: Partial<Widget>, days: DaysByDate): WidgetModel =>
    buildWidget({
      widget: { ...NEW_WIDGET, period: 'week', ...changes },
      today: '2026-12-28',
      days,
      metrics: ALL,
      units: 'metric',
    });
  const days: DaysByDate = {
    '2026-12-27': { restingHeartRate: 50, stress: 30, activities: [] },
    '2026-12-28': { restingHeartRate: 51, stress: 40, activities: run('Run', 10) },
  };

  it('does not compare one day with one day', () => {
    expect(contentOf(onMonday({ kind: 'what changed' }, days), 'highlights').entries).toEqual([]);
  });

  it('shows what is known so far, and never a week made of one day', () => {
    const { tiles } = contentOf(
      onMonday({ values: ['stress', 'restingHeartRate'] }, days),
      'values',
    );
    const training = onMonday({ kind: 'card', cardId: 'trainingTime' }, days);

    expect(tiles.map(({ value }) => value)).toEqual(['40', '51 bpm']);
    expect(contentOf(training, 'card').card.figures[0]).toEqual({
      label: 'Total',
      value: '30 min',
    });
  });
});

it('compares a total only when most of the days before are known', () => {
  const days = daysAgo(40, () => ({ activities: run('Run', 5) }));
  const { tiles } = contentOf(
    build({ values: ['Workouts', 'Running distance'], period: 30 }, days),
    'values',
  );

  // Only 10 of the 30 days before are known.
  expect(tiles.map(({ value, note }) => `${value}, ${note}`)).toEqual([
    '30, total',
    '150 km, total',
  ]);
});

it('does not call a day in the future today', () => {
  const { card } = contentOf(
    build({ kind: 'card', day: '2027-01-03', period: 'today' }, {}),
    'card',
  );

  expect(card.figures[0]?.label).toBe('Jan 3');
  expect(card.note?.text).toBe('No value for this day');
});

describe('workouts', () => {
  const days: DaysByDate = {
    '2026-12-01': { activities: run('Too long ago', 5) },
    '2026-12-28': { activities: run('Easy run', 6) },
    '2026-12-30': {
      activities: [
        { type: 'running', name: 'Intervals', minutes: 45, distanceKm: 8, averageHeartRate: 160 },
        { type: 'strength_training', minutes: 40 },
      ],
    },
  };

  it('lists them with the newest first, and adds them up per sport', () => {
    const { workouts } = contentOf(build({ kind: 'workouts' }, days), 'workouts');

    expect(workouts.list.map(({ day, name, time }) => `${day} ${name} ${time}`)).toEqual([
      'Dec 30 Intervals 45 min',
      'Dec 30 Strength training 40 min',
      'Dec 28 Easy run 30 min',
    ]);
    expect(workouts.sports).toMatchObject([
      { name: 'Running', count: 2, time: '1 h 15 min', distance: '14 km' },
      { name: 'Strength training', count: 1, time: '40 min', distance: '–' },
    ]);
  });

  it('can show one sport, and keeps its color', () => {
    const all = contentOf(build({ kind: 'workouts' }, days), 'workouts').workouts;
    const one = contentOf(
      build({ kind: 'workouts', sport: 'Strength training' }, days),
      'workouts',
    ).workouts;

    expect(one.list).toHaveLength(1);
    expect(one.sports[0]?.color).toBe(all.sports[1]?.color);
  });

  it('needs the metric', () => {
    expect(() => build({ kind: 'workouts' }, days, ['sleep'])).toThrow('off in the settings');
  });
});

it('lists every average that moved, the unwanted ones first', () => {
  const days = daysAgo(60, (ago) => ({
    steps: ago < 30 ? 9000 : 5000 + (ago % 2),
    stress: ago < 30 ? 50 : 30 + (ago % 2),
    overnightHrv: 60,
  }));
  const { entries } = contentOf(build({ kind: 'what changed', period: 30 }, days), 'highlights');

  expect(entries.map(({ name, isUnwanted }) => [name, isUnwanted])).toEqual([
    ['Stress', true],
    ['Steps', false],
  ]);
});
