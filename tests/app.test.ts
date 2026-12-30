// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import WristlogPlugin from '../src/main.ts';
import { fakeGarmin, VALID_KEY } from './fakes/garmin.ts';
import { Plugin, type PluginSettingTab, resetWorld, world } from './fakes/obsidian.ts';

type Started = { plugin: Plugin; page: PluginSettingTab };

const DAILY = 'Wristlog/daily/2026-12.json';
const RAW = 'Wristlog/raw/2026/2026-12-29.json';
const HOUR = 3_600_000;

/** Starts the real plugin, with its real wiring, on the fake Obsidian. */
const startPlugin = async (saved: unknown = null): Promise<Started> => {
  const plugin: unknown = Reflect.construct(WristlogPlugin, []);

  if (!(plugin instanceof Plugin)) {
    throw new Error('The plugin must extend the Obsidian Plugin class.');
  }

  plugin.saved = saved;
  await plugin.onload();
  const [page] = plugin.tabs;

  if (!page) {
    throw new Error('The plugin added no settings page.');
  }

  return { plugin, page };
};

const startWithKey = (settings: object = {}): Promise<Started> =>
  startPlugin({ garminKeyName: 'garmin', ...settings });

/** The days in the daily file. */
const daily = (): unknown => {
  const file: unknown = JSON.parse(world.files.get(DAILY) ?? '{}');

  return typeof file === 'object' && file && 'days' in file ? file.days : undefined;
};
const allFiles = (): string => [...world.files.values()].join('\n');

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-30T12:00:00Z') });
  resetWorld();
  world.secrets.set('garmin', VALID_KEY);
  world.garmin = fakeGarmin();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('settings', () => {
  it('starts with the defaults', async () => {
    const { page } = await startPlugin();

    expect(page.shown()).toMatchObject({
      'Data folder': 'Wristlog',
      Units: 'metric',
      'Automatic sync': '6',
      Sleep: true,
      'Activity location': false,
    });
  });

  it('saves changes', async () => {
    const { plugin, page } = await startPlugin();

    await page.change('Data folder', 'Health/Garmin');
    await page.change('Units', 'imperial');
    await page.change('Automatic sync', '24');
    await page.change('Weight', false);
    await page.chooseKey('garmin');

    expect(plugin.saved).toEqual({
      dataFolder: 'Health/Garmin',
      units: 'imperial',
      syncIntervalHours: 24,
      garminKeyName: 'garmin',
      metrics: { weight: false },
    });
  });

  it('refuses a folder outside the vault', async () => {
    const { plugin, page } = await startPlugin();

    expect(await page.change('Data folder', '../private')).toBe(
      'Choose a folder inside your vault.',
    );
    expect(plugin.saved).toBeNull();
  });
});

describe('Sync now', () => {
  it('saves raw data and clean daily values', async () => {
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');

    expect([...world.files.keys()].sort()).toEqual([
      DAILY,
      'Wristlog/raw/2026/2026-12-28.json',
      RAW,
      'Wristlog/raw/2026/2026-12-30.json',
    ]);
    expect(daily()).toEqual({
      '2026-12-28': { activities: [] },
      '2026-12-29': {
        sleepScore: 80,
        sleepMinutes: 450,
        deepSleepMinutes: 90,
        sleepNeedMinutes: 480,
        overnightHrv: 60,
        weeklyHrv: 58,
        hrvStatus: 'BALANCED',
        lowestBalancedHrv: 50,
        highestBalancedHrv: 70,
        restingHeartRate: 50,
        overnightHeartRate: 52,
        lowestHeartRate: 45,
        highestHeartRate: 140,
        stress: 30,
        highestBodyBattery: 90,
        lowestBodyBattery: 20,
        bloodOxygen: 95,
        respiration: 14,
        lowestRespiration: 10,
        highestRespiration: 20,
        overnightRespiration: 13,
        steps: 9000,
        floorsClimbed: 12,
        floorsDescended: 10,
        totalCalories: 2400,
        activeCalories: 600,
        restingCalories: 1800,
        moderateIntensityMinutes: 20,
        vigorousIntensityMinutes: 15,
        runningVo2Max: 45.2,
        weightKg: 70.5,
        hydrationMl: 2000,
        activities: [
          {
            id: 1,
            type: 'running',
            name: 'Lunch run',
            start: '2026-12-29 12:10:00',
            minutes: 30,
            distanceKm: 5.01,
            averageHeartRate: 150,
            calories: 400,
          },
        ],
      },
      // Zero steps is a value. Stress of −1 means the watch had no reading.
      '2026-12-30': { steps: 0, activities: [] },
    });
    expect(world.notices).toEqual(['Your Garmin data is up to date.']);
  });

  it('asks for a key first', async () => {
    const { plugin } = await startPlugin();
    await plugin.run('Sync now');

    expect(world.notices).toEqual(['Add your Garmin key in the Wristlog settings first.']);
    expect(world.requests).toEqual([]);
  });

  it('talks only to Garmin and never saves the key or the token', async () => {
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');

    const hosts = new Set(world.requests.map(({ url }) => new URL(url).host));

    expect(hosts).toEqual(new Set(['personal.connectapi.garmin.com']));
    expect(`${allFiles()}${JSON.stringify(plugin.saved)}`).not.toMatch(/made-up-(key|token)/);
  });

  it('leaves activity location out unless it is on', async () => {
    const { plugin, page } = await startWithKey();
    await plugin.run('Sync now');

    expect(allFiles()).not.toMatch(/12\.34|56\.78|Sample Town/);

    await page.change('Activity location', true);
    await plugin.run('Sync now');

    expect(world.files.get(RAW)).toMatch(/12\.34/);
  });

  it('does not import a metric that is off, and keeps what it imported before', async () => {
    const { plugin, page } = await startWithKey({ metrics: { hrv: false } });
    await plugin.run('Sync now');

    expect(world.requests.some(({ url }) => url.includes('hrv'))).toBe(false);
    expect(daily()).not.toHaveProperty(['2026-12-29', 'overnightHrv']);

    await page.change('Weight', false);
    world.requests.length = 0;
    await plugin.run('Sync now');

    expect(world.requests.some(({ url }) => url.includes('weight'))).toBe(false);
    expect(daily()).toHaveProperty(['2026-12-29', 'weightKg'], 70.5);
  });

  it('removes an activity that was deleted in Garmin', async () => {
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');
    world.garmin = fakeGarmin({ 'search/activities': { status: 200, text: '[]' } });
    await plugin.run('Sync now');

    expect(daily()).toHaveProperty(['2026-12-29', 'activities'], []);
  });

  it('saves the rest when one kind of data fails', async () => {
    world.garmin = fakeGarmin({
      dailySleep: { status: 500, text: 'broken' },
      'weight/range': { status: 200, text: '{"changed":true}' },
    });
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');

    expect(daily()).toHaveProperty(['2026-12-29', 'steps'], 9000);
    expect(world.notices).toEqual(['Wristlog: Garmin data that could not be read: sleep, weight.']);
  });

  it('notes in the raw file what could not be read, until it can', async () => {
    world.garmin = fakeGarmin({ dailySleep: { status: 500, text: 'broken' } });
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');
    expect(JSON.parse(world.files.get(RAW) ?? '')).toHaveProperty('failed', ['sleep']);

    world.garmin = fakeGarmin();
    await plugin.run('Sync now');
    expect(JSON.parse(world.files.get(RAW) ?? '')).toHaveProperty('failed', []);
  });

  it('stops when Garmin limits requests', async () => {
    world.garmin = fakeGarmin({ hrv: { status: 429, text: '' } });
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');

    expect(world.files.size).toBe(0);
    expect(world.notices[0]).toContain('limiting requests');
  });

  it('names a damaged file instead of overwriting it', async () => {
    world.files.set(RAW, 'not json');
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');

    expect(world.files.get(RAW)).toBe('not json');
    expect(world.notices[0]).toContain(`${RAW} is damaged`);
  });
});

describe('automatic sync', () => {
  const logins = (): number => world.requests.filter(({ method }) => method === 'POST').length;

  it('runs at start and then at the chosen interval', async () => {
    const { plugin } = await startWithKey({ syncIntervalHours: 1 });
    plugin.layoutReady();
    await vi.advanceTimersByTimeAsync(0);
    expect(logins()).toBe(1);

    await vi.advanceTimersByTimeAsync(HOUR / 2);
    expect(logins()).toBe(1);

    await vi.advanceTimersByTimeAsync(HOUR);
    expect(logins()).toBe(2);
    expect(world.notices).toEqual([]);
  });

  it('does nothing when it is off', async () => {
    const { plugin } = await startWithKey({ syncIntervalHours: 0 });
    plugin.layoutReady();
    await vi.advanceTimersByTimeAsync(24 * HOUR);

    expect(world.requests).toEqual([]);
  });

  it('pauses after a rejected key, says so once and continues with a new key', async () => {
    world.secrets.set('garmin', 'expired');
    const { plugin } = await startWithKey({ syncIntervalHours: 1 });
    plugin.layoutReady();
    await vi.advanceTimersByTimeAsync(5 * HOUR);

    expect(logins()).toBe(1);
    expect(world.notices).toEqual([
      'Wristlog: Garmin did not accept your key. It may have expired.',
    ]);

    world.secrets.set('garmin', VALID_KEY);
    await vi.advanceTimersByTimeAsync(HOUR / 6);

    expect(daily()).toHaveProperty(['2026-12-29', 'steps'], 9000);
  });
});

describe('Rebuild daily files', () => {
  it('gives the same result without contacting Garmin', async () => {
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');
    const before = world.files.get(DAILY);
    world.files.delete(DAILY);
    world.requests.length = 0;

    await plugin.run('Rebuild daily files from saved data');

    expect(world.files.get(DAILY)).toBe(before);
    expect(world.requests).toEqual([]);
  });
});
