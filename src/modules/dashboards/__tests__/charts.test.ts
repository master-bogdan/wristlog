import { describe, expect, it } from 'vitest';

import type { DailyValues } from '#modules/metrics';

import { activityCharts } from '../services/activity-charts.service.ts';
import { recoveryCharts } from '../services/recovery-charts.service.ts';
import type { ChartModel, ChartsInput } from '../types/chart.types.ts';
import { weekOf } from '../utils/chart-numbers.utils.ts';

// 30 December 2026 is a Wednesday.
const input = (
  days: Record<string, DailyValues>,
  changes: Partial<ChartsInput> = {},
): ChartsInput => ({
  days,
  today: '2026-12-30',
  period: 7,
  metrics: ['sleep', 'hrv', 'heartRate', 'stress', 'bodyBattery', 'steps', 'activities'],
  units: 'metric',
  ...changes,
});
const chart = (charts: ChartModel[], title: string): ChartModel | undefined =>
  charts.find((model) => model.title === title);
const activity = (type: string, minutes: number, distanceKm?: number): DailyValues => ({
  activities: [{ type, minutes, ...(distanceKm === undefined ? {} : { distanceKm }) }],
});

describe('Recovery', () => {
  it('leaves a gap for a missing value and does not count it in the average', () => {
    const charts = recoveryCharts(
      input({ '2026-12-28': { restingHeartRate: 50 }, '2026-12-30': { restingHeartRate: 54 } }),
    );

    expect(chart(charts, 'Resting heart rate')).toMatchObject({
      series: [{ values: [null, null, null, null, 50, null, 54] }],
      headlines: [{ value: '52 bpm' }],
    });
  });

  it('shows a dash when nothing is known', () => {
    expect(chart(recoveryCharts(input({})), 'Stress')?.headlines[0]?.value).toBe('–');
  });
});

describe('Activity', () => {
  it('starts weeks on Monday', () => {
    expect(['2026-12-27', '2026-12-28', '2026-12-30'].map(weekOf)).toEqual([
      '2026-12-21',
      '2026-12-28',
      '2026-12-28',
    ]);
  });

  it('adds up whole weeks, also the one the period starts in', () => {
    // The last 30 days start on Tuesday 1 December, one day into that week.
    const days = {
      '2026-11-29': activity('running', 600),
      '2026-11-30': activity('running', 60),
      '2026-12-02': activity('trail_running', 30),
      '2026-12-30': activity('running', 90),
    };
    const time = chart(activityCharts(input(days, { period: 30 })), 'Time per sport');

    expect(time?.dates).toEqual([
      '2026-11-30',
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
    ]);
    expect(time?.series).toEqual([{ name: 'Running', color: 'blue', values: [1.5, 0, 0, 0, 1.5] }]);
  });

  it('keeps the color of a sport when the period changes, and groups the small ones', () => {
    const days = {
      '2026-11-10': activity('running', 900),
      '2026-12-25': activity('road_biking', 300),
      '2026-12-26': activity('strength_training', 200),
      '2026-12-27': activity('yoga', 20),
      '2026-12-28': activity('lap_swimming', 30),
    };
    const colors = (period: 7 | 90): string[] | undefined =>
      chart(activityCharts(input(days, { period })), 'Time per sport')?.series.map(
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
      '2026-12-30': activity('strength_training', 60),
    };
    const distance = chart(
      activityCharts(input(days, { units: 'imperial' })),
      'Distance per sport',
    );

    expect(distance?.series).toHaveLength(1);
    expect(distance?.headlines).toEqual([{ label: 'Total', value: '6.2 mi' }]);
  });
});
