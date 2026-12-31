import { describe, expect, it } from 'vitest';

import { addDays } from '#common';
import { type DailyValues, METRICS } from '#modules/metrics';

import type { CardsInput } from '../services/card-history.service.ts';
import { worthALook } from '../services/highlights.service.ts';
import type { DaysByDate } from '../types/card.types.ts';

const TODAY = '2026-12-30';

/** Builds 80 days from how long ago they were. 0 is today. */
const daysAgo = (valuesOf: (ago: number) => DailyValues): DaysByDate =>
  Object.fromEntries(Array.from({ length: 80 }, (_, ago) => [addDays(TODAY, -ago), valuesOf(ago)]));

const look = (days: DaysByDate, changes: Partial<CardsInput> = {}, cards?: string[]): string[] =>
  worthALook(
    {
      days,
      lastDay: TODAY,
      isLastDayOver: false,
      period: 'today',
      metrics: METRICS.map(({ id }) => id),
      units: 'metric',
      ...changes,
    },
    cards,
  ).map(({ name, text, isUnwanted }) => `${isUnwanted ? '!' : ''}${name}: ${text}`);

/** Between 50 and 53, once 65, and different on the last days. */
const heart = (lastDays: number[]): DaysByDate =>
  daysAgo((ago) => ({
    restingHeartRate: lastDays[ago] ?? (ago === 30 ? 65 : 50 + (ago % 4)),
  }));

describe('worth a look', () => {
  it('waits for the second day in a row', () => {
    expect(look(heart([60]))).toEqual([]);
    expect(look(heart([60, 60]))).toEqual([
      '!Resting heart rate: 60 bpm, above your usual 50–53 bpm, 2 days in a row',
    ]);
  });

  it('shows the highest value in 60 days at once', () => {
    expect(look(heart([66]))).toEqual(['!Resting heart rate: 66 bpm, highest in 60 days']);
    // Only as high as the highest one is no record.
    expect(look(heart([65]))).toEqual([]);
  });

  it('shows good surprises too, after the others', () => {
    const days = daysAgo((ago) => ({
      sleepScore: ago < 2 ? 95 : 70 + (ago % 5),
      stress: ago === 1 || ago === 2 ? 60 : 30 + (ago % 4),
    }));

    expect(look(days)).toEqual([
      '!Stress: 60 yesterday, above your usual 30–33, 2 days in a row',
      'Sleep score: 95, above your usual 70–74, 2 days in a row',
    ]);
  });

  it('counts a streak only on one side of the range', () => {
    expect(look(heart([60, 40, 60]))).toEqual([]);
  });

  it('forgets a streak that ended', () => {
    expect(look(heart([51, 60, 60, 60]))).toEqual([]);
  });

  it('checks time asleep, also when it was very short once', () => {
    const days = daysAgo((ago) => ({ sleepMinutes: ago === 0 ? 290 : 420 + (ago % 5) }));

    expect(look(days)).toEqual(['!Time asleep: 4 h 50 min, lowest in 60 days']);
  });

  it("uses Garmin's own range for heart rate variability", () => {
    const days = daysAgo((ago) => ({
      overnightHrv: ago < 2 ? 40 : 60 + (ago % 4),
      lowestBalancedHrv: 50,
      highestBalancedHrv: 70,
    }));

    expect(look(days)).toEqual([
      '!Overnight HRV: 40 ms, below your usual 50–70 ms, 2 days in a row',
    ]);
  });

  it('does not judge a day that is not over', () => {
    const days = daysAgo((ago) => ({ stress: ago === 0 ? 90 : 30 + (ago % 4) }));

    expect(look(days)).toEqual([]);
    expect(look(days, { isLastDayOver: true })).toEqual(['!Stress: 90, highest in 60 days']);
  });

  it('checks only the given cards and the metrics that are on', () => {
    const days = daysAgo((ago) => ({
      restingHeartRate: ago < 2 ? 70 : 50 + (ago % 4),
      sleepScore: ago < 2 ? 20 : 70 + (ago % 5),
    }));

    expect(look(days)).toHaveLength(2);
    expect(look(days, {}, ['sleep'])).toEqual([expect.stringContaining('Sleep score')]);
    expect(look(days, { metrics: ['heartRate'] })).toEqual([
      expect.stringContaining('Resting heart rate'),
    ]);
  });
});
