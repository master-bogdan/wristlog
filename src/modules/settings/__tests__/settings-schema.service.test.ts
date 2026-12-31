import { describe, expect, it } from 'vitest';

import { isVaultFolder, parseSettings } from '../services/settings-schema.service.ts';

const DEFAULTS = {
  dataFolder: 'Wristlog',
  units: 'metric',
  syncIntervalHours: 6,
  howFarBack: '90',
  isStarted: false,
  garminKeyName: '',
  metrics: {},
  dashboards: null,
};

describe('parseSettings', () => {
  it.each([null, undefined, 'broken', 42, []])('uses the defaults for %j', (saved) => {
    expect(parseSettings(saved)).toEqual(DEFAULTS);
  });

  it('keeps saved values', () => {
    const saved = {
      dataFolder: 'Health/Garmin',
      units: 'imperial',
      syncIntervalHours: 0,
      howFarBack: 'everything',
      isStarted: true,
      garminKeyName: 'garmin',
      metrics: { weight: false },
      dashboards: [{ name: 'Mine', cards: ['sleep'] }],
    };

    expect(parseSettings(saved)).toEqual(saved);
  });

  it('replaces only the value that is wrong', () => {
    const saved = {
      dataFolder: '../outside',
      units: 'imperial',
      syncIntervalHours: 5,
      dashboards: [{ name: 'No cards' }],
    };

    expect(parseSettings(saved)).toEqual({ ...DEFAULTS, units: 'imperial' });
  });
});

it('keeps the other switches when one is wrong', () => {
  const saved = { metrics: { weight: false, sleep: 'yes', steps: false } };

  expect(parseSettings(saved).metrics).toEqual({ weight: false, steps: false });
});

describe('isVaultFolder', () => {
  it.each(['Wristlog', 'Health/Garmin', 'My data'])('accepts %s', (path) => {
    expect(isVaultFolder(path)).toBe(true);
  });

  it.each([
    'file:/etc',
    'C:/x',
    '.obsidian',
    'a/.git',
    '',
    ' ',
    '/etc',
    '..',
    'a/../../b',
    'a\\..\\b',
    './a',
    'a//b',
  ])('rejects %j', (path) => {
    expect(isVaultFolder(path)).toBe(false);
  });
});
