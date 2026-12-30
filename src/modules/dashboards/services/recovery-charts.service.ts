import { addDays, daysIn } from '#common';
import type { MetricId } from '#modules/metrics';

import type { ChartModel, ChartsInput, Values } from '../types/chart.types.ts';
import {
  averageOf,
  formatHours,
  MINUTES_PER_HOUR,
  numbersOf,
} from '../utils/chart-numbers.utils.ts';

const formatWhole = (value: number): string => String(Math.round(value));
const formatMilliseconds = (value: number): string => `${Math.round(value)} ms`;
const formatBeats = (value: number): string => `${Math.round(value)} bpm`;

export const recoveryCharts = ({ days, today, period, metrics }: ChartsInput): ChartModel[] => {
  const dates = daysIn({ from: addDays(today, 1 - period), to: today });
  const daily = (name: string): Values => numbersOf(days, dates, name);
  const hours = (name: string): Values =>
    daily(name).map((minutes) => (minutes === null ? null : minutes / MINUTES_PER_HOUR));
  const base = { dates, isWeekly: false };
  const hrv = daily('overnightHrv');
  const restingHeartRate = daily('restingHeartRate');
  const stress = daily('stress');
  const lowestBattery = daily('lowestBodyBattery');
  const highestBattery = daily('highestBodyBattery');

  const charts: (ChartModel & { metric: MetricId })[] = [
    {
      ...base,
      metric: 'sleep',
      title: 'Sleep',
      unit: 'Hours',
      form: 'bars',
      series: [
        { name: 'Deep', color: 'blue', values: hours('deepSleepMinutes') },
        { name: 'Light', color: 'aqua', values: hours('lightSleepMinutes') },
        { name: 'REM', color: 'violet', values: hours('remSleepMinutes') },
        { name: 'Awake', color: 'orange', values: hours('awakeMinutes') },
      ],
      headlines: [
        { label: 'Average sleep', value: averageOf(hours('sleepMinutes'), formatHours) },
        { label: 'Average score', value: averageOf(daily('sleepScore'), formatWhole) },
      ],
      format: formatHours,
    },
    {
      ...base,
      metric: 'hrv',
      title: 'Heart rate variability',
      unit: 'Milliseconds',
      form: 'line',
      series: [{ name: 'Overnight', color: 'blue', values: hrv }],
      band: {
        name: 'Your normal range',
        low: daily('lowestBalancedHrv'),
        high: daily('highestBalancedHrv'),
      },
      headlines: [{ label: 'Average', value: averageOf(hrv, formatMilliseconds) }],
      format: formatMilliseconds,
    },
    {
      ...base,
      metric: 'heartRate',
      title: 'Resting heart rate',
      unit: 'Beats per minute',
      form: 'line',
      series: [{ name: 'Resting heart rate', color: 'blue', values: restingHeartRate }],
      headlines: [{ label: 'Average', value: averageOf(restingHeartRate, formatBeats) }],
      format: formatBeats,
    },
    {
      ...base,
      metric: 'stress',
      title: 'Stress',
      unit: '0 to 100',
      form: 'bars',
      series: [{ name: 'Average of the day', color: 'blue', values: stress }],
      headlines: [{ label: 'Average', value: averageOf(stress, formatWhole) }],
      format: formatWhole,
    },
    {
      ...base,
      metric: 'bodyBattery',
      title: 'Body Battery',
      unit: 'Lowest to highest, 0 to 100',
      form: 'ranges',
      series: [
        { name: 'Lowest', color: 'blue', values: lowestBattery },
        { name: 'Highest', color: 'blue', values: highestBattery },
      ],
      headlines: [
        { label: 'Average highest', value: averageOf(highestBattery, formatWhole) },
        { label: 'Average lowest', value: averageOf(lowestBattery, formatWhole) },
      ],
      format: formatWhole,
    },
  ];

  return charts.filter(({ metric }) => metrics.includes(metric));
};
