import { expect, it } from 'vitest';

import { chartConfig, type ChartTheme, summaryAt } from '../services/chart-config.service.ts';
import type { ChartModel } from '../types/chart.types.ts';

const theme: ChartTheme = {
  series: { blue: '#1', orange: '#2', aqua: '#3', violet: '#4', gray: '#5', pale: '#a' },
  band: '#6',
  warning: '#b',
  text: '#7',
  mutedText: '#8',
  grid: '#9',
  surface: '#0',
  font: 'sans-serif',
};
const model: ChartModel = {
  unit: 'Points',
  form: 'line',
  dates: ['2026-12-29', '2026-12-30'],
  isWeekly: false,
  isSmall: false,
  isJoined: false,
  series: [{ name: 'One', color: 'orange', values: [1, null] }],
  format: String,
};
const datasets = (changes: Partial<ChartModel>): unknown[] =>
  chartConfig({ model: { ...model, ...changes }, theme, labels: [] }).data.datasets;

it('keeps a missing value as a gap', () => {
  expect(datasets({})).toMatchObject([{ data: [1, null], borderColor: '#2', spanGaps: false }]);
});

it('joins values that are days apart when they are rare', () => {
  expect(datasets({ isJoined: true })).toMatchObject([{ spanGaps: true, pointRadius: 3 }]);
});

it('draws marks and the average over the values, and the usual range behind them', () => {
  const layers = datasets({
    average: [1, 1],
    marks: [null, 9],
    goal: { name: 'goal', values: [5, 5] },
    band: { name: 'Usual', low: [0, 0], high: [2, 2] },
  });

  expect(layers).toMatchObject([
    { data: [null, 9], showLine: false, pointBackgroundColor: '#b' },
    { label: '7-day average' },
    { label: 'goal', borderDash: [4, 4] },
    { label: 'One' },
    { fill: false },
    { fill: '-1' },
  ]);
});

it('draws a range only when both ends are known', () => {
  const series: ChartModel['series'] = [
    { name: 'Lowest', color: 'blue', values: [10, 20] },
    { name: 'Highest', color: 'blue', values: [90, null] },
  ];

  expect(datasets({ form: 'ranges', series })).toMatchObject([{ data: [[10, 90], null] }]);
});

it('sums up a day in one line for a small chart', () => {
  const stacked: ChartModel['series'] = [
    { name: 'Deep', color: 'blue', values: [1, 2] },
    { name: 'Light', color: 'aqua', values: [4, null] },
  ];

  expect(summaryAt({ ...model, form: 'bars', series: stacked }, 0)).toBe('5');
  expect(summaryAt({ ...model, form: 'bars', series: stacked }, 1)).toBe('2');
  expect(summaryAt({ ...model, form: 'ranges', series: stacked }, 0)).toBe('1 – 4');
});
