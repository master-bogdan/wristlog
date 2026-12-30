import { expect, it } from 'vitest';

import { chartConfig, type ChartTheme } from '../services/chart-config.service.ts';
import type { ChartModel } from '../types/chart.types.ts';

const theme: ChartTheme = {
  series: { blue: '#1', orange: '#2', aqua: '#3', violet: '#4', gray: '#5' },
  band: '#6',
  text: '#7',
  mutedText: '#8',
  grid: '#9',
  surface: '#0',
  font: 'sans-serif',
};
const model: ChartModel = {
  title: 'Made up',
  unit: 'Points',
  form: 'line',
  dates: ['2026-12-29', '2026-12-30'],
  isWeekly: false,
  series: [{ name: 'One', color: 'orange', values: [1, null] }],
  headlines: [],
  format: String,
};
const datasets = (changes: Partial<ChartModel>): unknown[] =>
  chartConfig({ model: { ...model, ...changes }, theme, labels: [] }).data.datasets;

it('keeps a missing value as a gap', () => {
  expect(datasets({})).toMatchObject([{ data: [1, null], borderColor: '#2' }]);
});

it('draws the normal range behind the line', () => {
  const band = { name: 'Normal', low: [0, 0], high: [2, 2] };

  expect(datasets({ band })).toMatchObject([{ label: 'One' }, { fill: false }, { fill: '-1' }]);
});

it('draws a range only when both ends are known', () => {
  const series: ChartModel['series'] = [
    { name: 'Lowest', color: 'blue', values: [10, 20] },
    { name: 'Highest', color: 'blue', values: [90, null] },
  ];

  expect(datasets({ form: 'ranges', series })).toMatchObject([{ data: [[10, 90], null] }]);
});
