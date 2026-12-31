import { describe, expect, it } from 'vitest';

import { addDays } from '#common';
import type { DailyValues } from '#modules/metrics';
import { METRICS } from '#modules/metrics';

import type { CardsInput } from '../services/card-history.service.ts';
import { buildCards } from '../services/cards.service.ts';
import type { CardModel, DaysByDate, Period } from '../types/card.types.ts';

// 30 December 2026 is a Wednesday.
const TODAY = '2026-12-30';

/** Builds days from how long ago they were. 0 is today. */
const daysAgo = (count: number, valuesOf: (ago: number) => DailyValues): DaysByDate =>
  Object.fromEntries(
    Array.from({ length: count }, (_, ago) => [addDays(TODAY, -ago), valuesOf(ago)]),
  );

const card = (id: string, days: DaysByDate, changes: Partial<CardsInput> = {}): CardModel => {
  const found = buildCards({
    days,
    lastDay: TODAY,
    isLastDayOver: false,
    period: 'today',
    metrics: METRICS.map((metric) => metric.id),
    units: 'metric',
    ...changes,
  }).find((other) => other.id === id);

  if (!found) {
    throw new Error(`There is no card "${id}".`);
  }

  return found;
};
const figure = ({ figures }: CardModel, label: string): string | undefined =>
  figures.find((other) => other.label === label)?.value;

const activity = (type: string, minutes: number, distanceKm?: number): DailyValues => ({
  activities: [{ type, minutes, ...(distanceKm === undefined ? {} : { distanceKm }) }],
});

/** Between 50 and 53 for a long time, then higher on the last days. */
const restingHeartRate = (highDays: number, high = 60): DaysByDate =>
  daysAgo(80, (ago) => ({ restingHeartRate: ago < highDays ? high : 50 + (ago % 4) }));

describe('today', () => {
  it('compares the number with the usual range', () => {
    expect(card('restingHeartRate', restingHeartRate(0))).toMatchObject({
      figures: [{ label: 'Today', value: '50 bpm' }],
      note: { text: '✓ In your usual 50–53 bpm', isUnwanted: false },
      highlight: null,
    });
    expect(card('restingHeartRate', restingHeartRate(1)).note).toEqual({
      text: '▲ Above your usual 50–53 bpm',
      isUnwanted: true,
    });
  });

  it('does not warn about the good direction', () => {
    const { note, highlight } = card('restingHeartRate', restingHeartRate(3, 40));

    expect(note).toEqual({ text: '▼ Below your usual 50–53 bpm', isUnwanted: false });
    expect(highlight).toBeNull();
  });

  it('points something out only from the second day in a row', () => {
    expect(card('restingHeartRate', restingHeartRate(1)).highlight).toBeNull();
    expect(card('restingHeartRate', restingHeartRate(2)).highlight).toEqual({
      text: '60 bpm, above your usual 50–53 bpm, 2 days in a row',
      direction: 'up',
      isUnwanted: true,
    });
  });

  it("uses Garmin's own range when there is one", () => {
    const days = daysAgo(2, () => ({
      overnightHrv: 40,
      lowestBalancedHrv: 50,
      highestBalancedHrv: 70,
    }));

    expect(card('hrv', days).highlight?.text).toBe(
      '40 ms, below your usual 50–70 ms, 2 days in a row',
    );
  });

  it('does not judge a day that is not over', () => {
    const days = daysAgo(80, (ago) => ({ stress: ago < 3 ? 80 : 30 + (ago % 4) }));

    expect(card('stress', days)).toMatchObject({
      figures: [{ label: 'So far today', value: '80' }],
      note: { text: 'Usually 30–33 for a whole day', isUnwanted: false },
      highlight: { text: '80 yesterday, above your usual 30–33, 2 days in a row' },
    });
  });

  it('forgets a streak that ended', () => {
    const days = daysAgo(80, (ago) => ({
      restingHeartRate: ago > 0 && ago < 5 ? 60 : 50 + (ago % 4),
    }));

    expect(card('restingHeartRate', days).highlight).toBeNull();
  });

  it('says how much is left to a goal', () => {
    const steps = (count: number): CardModel['note'] =>
      card('steps', { [TODAY]: { steps: count, stepsGoal: 8000 } }).note;

    expect(steps(5000)?.text).toBe('3,000 under your goal of 8,000');
    expect(steps(8000)?.text).toBe('✓ Reached your goal of 8,000');
  });

  it('adds up the last 7 days for the weekly goal, with vigorous minutes twice', () => {
    const days = daysAgo(10, () => ({
      moderateIntensityMinutes: 5,
      vigorousIntensityMinutes: 5,
      weeklyIntensityMinutesGoal: 150,
    }));

    expect(card('intensityMinutes', days)).toMatchObject({
      figures: [{ label: 'Last 7 days', value: '105 min' }],
      note: { text: '45 min under your weekly goal of 150 min' },
    });
  });

  it('shows the latest weight with its day', () => {
    const days = { '2026-12-20': { weightKg: 70 }, [TODAY]: { steps: 1 } };

    expect(card('weight', days).figures).toEqual([{ label: 'Latest, Dec 20', value: '70 kg' }]);
    expect(card('weight', days, { units: 'imperial' }).figures[0]?.value).toBe('154.3 lb');
    expect(card('weight', days).chart.dates).toHaveLength(90);
  });

  it('shows a dash when today has no value', () => {
    const missing = card('sleep', { '2026-12-29': { sleepMinutes: 420 } });

    expect(missing.figures).toEqual([{ label: 'Today', value: '–' }]);
    expect(missing.note?.text).toBe('No value for today yet');
  });

  it('leaves out a goal whose metric is off', () => {
    const days = { [TODAY]: { sleepMinutes: 420, sleepNeedMinutes: 480, sleepScore: 80 } };

    expect(card('sleep', days)).toMatchObject({
      figures: [{ value: '7 h 0 min' }, { label: 'Score', value: '80' }],
      note: { text: '1 h 0 min under your sleep need of 8 h 0 min' },
    });
    expect(card('sleep', days, { metrics: ['sleep'] }).note).toBeUndefined();
  });
});

describe('a day that is over', () => {
  const over = { isLastDayOver: true };

  it('names the day and compares its final number', () => {
    const days = daysAgo(80, (ago) => ({ stress: ago === 0 ? 80 : 30 + (ago % 4) }));

    expect(card('stress', days, over)).toMatchObject({
      figures: [{ label: 'Dec 30', value: '80' }],
      note: { text: '▲ Above your usual 30–33', isUnwanted: true },
    });
  });

  it('counts its value in averages and goals', () => {
    const days = daysAgo(7, () => ({ steps: 9000, stepsGoal: 8000 }));
    const steps = card('steps', days, { ...over, period: 7 });

    expect(figure(steps, 'Days you reached your goal')).toBe('7 of 7');
  });

  it('says so when it has no value', () => {
    expect(card('steps', {}, over).note?.text).toBe('No value for this day');
    expect(card('trainingTime', {}, over).figures[0]?.label).toBe('7 days up to Dec 30');
  });
});

describe('a period', () => {
  const twoMonths = (now: number, before: number): DaysByDate =>
    // Goes up and down by 2, so a change counts from 1.
    daysAgo(60, (ago) => ({ restingHeartRate: (ago < 30 ? now : before) + (ago % 2 ? 2 : -2) }));
  const compared = (days: DaysByDate, period: Period = 30): CardModel['figures'][number] => {
    const found = card('restingHeartRate', days, { period }).figures.find(({ label }) =>
      label.startsWith('Compared'),
    );

    return found ?? { label: 'none', value: 'none' };
  };

  it('leaves a gap for a missing value and does not count it in the average', () => {
    const days = { '2026-12-28': { restingHeartRate: 50 }, [TODAY]: { restingHeartRate: 54 } };
    const { chart, figures } = card('restingHeartRate', days, { period: 7 });

    expect(chart.series).toMatchObject([{ values: [null, null, null, null, 50, null, 54] }]);
    expect(chart.average).toEqual([null, null, null, null, 50, 50, 52]);
    expect(figures).toEqual([{ label: 'Average', value: '52 bpm' }]);
  });

  it('shows a change that is bigger than the usual ups and downs', () => {
    expect(compared(twoMonths(53, 50))).toEqual({
      label: 'Compared with the 30 days before',
      value: '↗ 3 bpm',
      isUnwanted: true,
    });
    expect(compared(twoMonths(47, 50))).toMatchObject({ value: '↘ 3 bpm', isUnwanted: false });
    expect(compared(twoMonths(50.9, 50)).value).toBe('→ About the same');
  });

  it('names the change in the highlights', () => {
    expect(card('restingHeartRate', twoMonths(53, 50), { period: 30 }).highlight).toEqual({
      text: '53 bpm on average, 3 bpm more than before',
      direction: 'up',
      isUnwanted: true,
    });
  });

  it('compares only when at least half of both periods is known', () => {
    // Only 14 of the 30 days before are known, and then 15.
    const known = (count: number): DaysByDate =>
      Object.fromEntries(Object.entries(twoMonths(53, 50)).slice(0, 30 + count));

    expect(compared(known(14)).value).toBe('none');
    expect(compared(known(15)).value).toBe('↗ 3 bpm');
  });

  it('counts goals only on days that are over', () => {
    const days = daysAgo(7, (ago) => ({ steps: ago < 3 ? 9000 : 100, stepsGoal: 8000 }));

    expect(figure(card('steps', days, { period: 7 }), 'Days you reached your goal')).toBe('2 of 6');
  });

  it('counts and marks the days out of the usual range', () => {
    const { figures, chart } = card('restingHeartRate', restingHeartRate(2), { period: 7 });

    expect(figures).toContainEqual({ label: 'Days above your usual', value: '2' });
    expect(chart.marks).toEqual([null, null, null, null, null, 60, 60]);
  });

  it('adds up whole weeks from Monday, also the one the period starts in', () => {
    // The last 30 days start on Tuesday 1 December, one day into that week.
    const days = {
      '2026-11-29': activity('running', 600),
      '2026-11-30': activity('running', 60),
      '2026-12-02': activity('trail_running', 30),
      [TODAY]: activity('running', 90),
    };
    const { chart } = card('trainingTime', days, { period: 30 });

    expect(chart.dates).toEqual([
      '2026-11-30',
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
    ]);
    expect(chart.series).toMatchObject([
      { name: 'Running', color: 'blue', values: [1.5, null, null, null, 1.5] },
    ]);
  });

  it('keeps the color of a sport when the period changes, and groups the small ones', () => {
    const days = {
      '2026-11-10': activity('running', 900),
      '2026-12-25': activity('road_biking', 300),
      '2026-12-26': activity('strength_training', 200),
      '2026-12-27': activity('yoga', 20),
      '2026-12-28': activity('lap_swimming', 30),
    };
    const colors = (period: Period): string[] =>
      card('trainingTime', days, { period }).chart.series.map(
        ({ name, color }) => `${name} ${color}`,
      );

    expect(colors(90)).toEqual([
      'Running blue',
      'Cycling orange',
      'Strength training aqua',
      'Other gray',
    ]);
    expect(colors(7)).toEqual(['Cycling orange', 'Strength training aqua', 'Other gray']);
  });

  it('converts distances and leaves out sports without one', () => {
    const days = {
      '2026-12-29': activity('running', 60, 10),
      [TODAY]: activity('strength_training', 60),
    };
    const distance = card('distance', days, { period: 7, units: 'imperial' });

    expect(distance.chart.series.map(({ name }) => name)).toEqual(['Running']);
    expect(distance.chart.format(6.21371)).toBe('6.2 mi');
  });

  it('draws the goal of a week only for weeks', () => {
    const days = daysAgo(30, () => ({
      moderateIntensityMinutes: 20,
      weeklyIntensityMinutesGoal: 150,
    }));

    expect(card('intensityMinutes', days, { period: 7 }).chart.goal).toBeUndefined();
    expect(card('intensityMinutes', days, { period: 30 }).chart.goal?.values).toEqual(
      Array.from({ length: 5 }, () => 150),
    );
  });
});

it('offers only cards whose metric is on, and knows which have data', () => {
  const cards = buildCards({
    days: { [TODAY]: { steps: 5 } },
    lastDay: TODAY,
    isLastDayOver: false,
    period: 7,
    metrics: ['steps', 'floors'],
    units: 'metric',
  });

  expect(cards.map(({ id, hasData }) => [id, hasData])).toEqual([
    ['steps', true],
    ['floors', false],
  ]);
});
