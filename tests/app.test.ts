// @vitest-environment happy-dom
import { readFile } from 'node:fs/promises';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { METRICS } from '#modules/metrics';

import WristlogPlugin from '../src/main.ts';
import { fakeGarmin, VALID_KEY } from './fakes/garmin.ts';
import { Plugin, type PluginSettingTab, resetWorld, world } from './fakes/obsidian.ts';

// The charts are drawn on a canvas, which tests don't have. Their numbers are also in a table.
vi.mock('chart.js', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  Chart: class {
    static register(): void {
      // Nothing to register.
    }

    destroy(): void {
      // Nothing to destroy.
    }
  },
}));

type Started = { plugin: Plugin; page: PluginSettingTab };

const DAILY = 'Wristlog/daily/2026-12.json';
const RAW = 'Wristlog/raw/2026/2026-12-29.json';
const HOUR = 3_600_000;
/** Names, photo links and comments in the made-up answers. */
const PEOPLE = /sample.(person|friend|praise)|photos\.test/i;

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
  startPlugin({ garminKeyName: 'garmin', isStarted: true, howFarBack: '3', ...settings });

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
      'How far back': '90',
      'Automatic sync': '6',
      Sleep: true,
      'Activity location': false,
    });
  });

  it('saves changes', async () => {
    const { plugin, page } = await startPlugin();

    await page.change('Data folder', 'Health/Garmin');
    await page.change('Units', 'imperial');
    await page.change('How far back', 'everything');
    await page.change('Automatic sync', '24');
    await page.change('Weight', false);
    await page.chooseKey('garmin');

    expect(plugin.saved).toEqual({
      dataFolder: 'Health/Garmin',
      units: 'imperial',
      syncIntervalHours: 24,
      howFarBack: 'everything',
      isStarted: false,
      garminKeyName: 'garmin',
      metrics: { weight: false },
      dashboards: null,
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

describe('help', () => {
  const BUG_FORM =
    'https://github.com/master-bogdan/wristlog/issues/new?template=bug.yml&wristlog=0.1.0&obsidian=1.16.2&system=Linux';
  const CONTACT_PAGE = 'https://master-bogdan.github.io/contacts/';

  it('opens the form with only the versions filled in, and the contact page', async () => {
    const openPage = vi.spyOn(window, 'open').mockReturnValue(null);
    const { page } = await startWithKey();

    await page.press('Report a bug');
    await page.press('Contact');

    expect(openPage.mock.calls).toEqual([[BUG_FORM], [CONTACT_PAGE]]);
  });

  it('fills in fields that the form has', async () => {
    const form = await readFile('.github/ISSUE_TEMPLATE/bug.yml', 'utf8');
    const fields = [...new URL(BUG_FORM).searchParams.keys()].filter((key) => key !== 'template');

    expect(fields.filter((field) => !form.includes(`id: ${field}\n`))).toEqual([]);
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
        stepsGoal: 8000,
        floorsClimbed: 12,
        floorsDescended: 10,
        floorsGoal: 10,
        totalCalories: 2400,
        activeCalories: 600,
        restingCalories: 1800,
        moderateIntensityMinutes: 20,
        vigorousIntensityMinutes: 15,
        weeklyIntensityMinutesGoal: 150,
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
            minutesInZones: [5, 15, 10, 0, 0],
            workouts: ['Easy run'],
          },
        ],
      },
      // Zero steps is a value. Stress of −1 means the watch had no reading.
      // Garmin gives only the heart rate zones that apply today.
      '2026-12-30': {
        steps: 0,
        fitnessAge: 30,
        achievableFitnessAge: 28,
        zone1Start: 100,
        zone2Start: 120,
        zone3Start: 140,
        activities: [],
      },
    });
    expect(world.notices).toEqual(['Your Garmin data is up to date.']);
  });

  it('brings in sensitive data only when it is on', async () => {
    const zip = 'Wristlog/raw/activities/2026/1.zip';
    const { plugin, page } = await startWithKey();
    await plugin.run('Sync now');

    expect(world.requests.some(({ url }) => /food|menstrual|download/.test(url))).toBe(false);

    await page.change('Food logs', true);
    await page.change('Menstrual cycle', true);
    await page.change('Original activity files', true);
    await plugin.run('Sync now');

    expect(daily()).toMatchObject({
      '2026-12-29': {
        caloriesEaten: 2100,
        proteinGrams: 90,
        carbohydrateGrams: 250,
        fatGrams: 70,
        cycleDay: 5,
        cyclePhase: 2,
      },
    });
    // Nothing was logged on this day, so Garmin's zeros are not values.
    expect(daily()).not.toHaveProperty(['2026-12-30', 'caloriesEaten']);
    expect(world.files.get(zip)).toContain('made-up zip');

    world.requests.length = 0;
    await plugin.run('Sync now');
    expect(world.requests.some(({ url }) => url.includes('download'))).toBe(false);
  });

  it('notes an original file that could not be read', async () => {
    world.garmin = fakeGarmin({ 'files/activity': { status: 500, text: '' } });
    const { plugin } = await startWithKey({ metrics: { originalFiles: true } });
    await plugin.run('Sync now');

    expect(JSON.parse(world.files.get(RAW) ?? '')).toHaveProperty('failed', [
      'original activity file (HTTP 500)',
    ]);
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

  it.each([true, false])('never saves people, with activity location %s', async (isOn) => {
    const { plugin } = await startWithKey({ metrics: { activityLocation: isOn } });
    await plugin.run('Sync now');

    expect(world.files.get(RAW)).toContain('Lunch run');
    expect(allFiles()).not.toMatch(PEOPLE);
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
    expect(world.notices).toEqual([
      'Wristlog could not read everything | Missing: sleep (HTTP 500), weight (unexpected answer: dailyWeightSummaries invalid_type).',
    ]);
  });

  it('notes in the raw file what could not be read, until it can', async () => {
    world.garmin = fakeGarmin({ dailySleep: { status: 500, text: 'broken' } });
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');
    expect(JSON.parse(world.files.get(RAW) ?? '')).toHaveProperty('failed', ['sleep (HTTP 500)']);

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
    const message =
      'Wristlog sync failed | Garmin did not accept your personal API key. It may be wrong or expired. Check or replace it in Settings → Wristlog → Garmin key.';
    expect(world.notices).toEqual([message]);
    expect(world.lastingNotices).toEqual([message]);

    world.secrets.set('garmin', VALID_KEY);
    await vi.advanceTimersByTimeAsync(HOUR / 6);

    expect(daily()).toHaveProperty(['2026-12-29', 'steps'], 9000);
  });
});

describe('a key that no longer works', () => {
  it.each([401, 403, 404])('asks for a new one when signing in gives HTTP %i', async (status) => {
    const garmin = fakeGarmin();
    world.garmin = (request) =>
      request.method === 'POST' ? { status, text: '' } : garmin(request);
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');

    expect(world.notices.at(-1)).toContain('Garmin did not accept your personal API key');
  });
});

describe('Start import', () => {
  it('imports nothing until it is pressed, then continues by itself', async () => {
    const { plugin, page } = await startPlugin({ garminKeyName: 'garmin', howFarBack: '3' });
    plugin.layoutReady();
    await vi.advanceTimersByTimeAsync(24 * HOUR);
    await plugin.run('Sync now');

    expect(world.requests).toEqual([]);
    expect(world.notices).toEqual(['Press "Start import" in the Wristlog settings first.']);
    expect(page.buttons()).toEqual(['Start import']);

    await page.press('Start import');

    expect(world.files.has(DAILY)).toBe(true);
    expect(page.buttons()).toEqual(['Sync now']);

    world.requests.length = 0;
    await vi.advanceTimersByTimeAsync(7 * HOUR);
    expect(world.requests).not.toEqual([]);
  });

  it('asks for a key and stays available without one', async () => {
    const { page } = await startPlugin();
    await page.press('Start import');

    expect(world.notices).toEqual(['Add your Garmin key in the Wristlog settings first.']);
    expect(page.buttons()).toEqual(['Start import']);
  });

  it('turns into a button that syncs', async () => {
    const { page } = await startWithKey();
    await page.press('Sync now');

    expect(world.notices).toEqual(['Your Garmin data is up to date.']);
  });
});

describe('filling missing days', () => {
  const DAY = 24 * HOUR;
  const rawDays = (): string[] =>
    [...world.files.keys()].flatMap((path) => /raw\/\d+\/(.+)\.json/.exec(path)?.[1] ?? []).sort();
  /** The periods asked for, in order, as "from to". */
  const periods = (part = 'dailysummaries'): string[] =>
    world.requests
      .filter(({ url }) => url.includes(part))
      .map(({ url }) => (url.match(/\d{4}-\d{2}-\d{2}/g) ?? []).join(' '));

  it('goes back as far as chosen, newest first, and shows how far it is', async () => {
    const { plugin } = await startWithKey({ howFarBack: '90' });
    await plugin.run('Sync now');

    expect(periods()).toEqual(['2026-12-28 2026-12-30', '2026-10-02 2026-12-27']);
    expect(periods('dailySleep')).toEqual([
      '2026-12-28 2026-12-30',
      '2026-11-27 2026-12-27',
      '2026-10-27 2026-11-26',
      '2026-10-02 2026-10-26',
    ]);
    expect(rawDays()).toHaveLength(90);
    expect(world.files.has('Wristlog/daily/2026-10.json')).toBe(true);
    expect(world.progress.filter((text) => !text.includes('details'))).toEqual([
      'Importing from Garmin: 3 of 90 days',
      'Importing from Garmin: 31 of 90 days',
      'Importing from Garmin: 59 of 90 days',
      'Importing from Garmin: 87 of 90 days',
    ]);
    expect(world.progress.at(-1)).toBe('Importing details from Garmin: 89 of 90 days');
    expect(world.isProgressOpen).toBe(false);
  });

  it('fills the dashboards of a year with few requests', async () => {
    const { plugin } = await startWithKey({ howFarBack: '365' });
    await plugin.run('Sync now');
    const details = ['fitnessage', 'heartRateZones', 'workouts'];
    const forDashboards = world.requests.filter(
      ({ method, url }) => method === 'GET' && !details.some((part) => url.includes(part)),
    );

    expect(rawDays()).toHaveLength(365);
    expect(forDashboards).toHaveLength(48);
  });

  it('asks for weight four weeks at a time, because longer answers could be cut off', async () => {
    const { plugin } = await startWithKey({ howFarBack: '90' });
    await plugin.run('Sync now');

    expect(periods('weight/range')).toEqual([
      '2026-12-28 2026-12-30',
      '2026-11-30 2026-12-27',
      '2026-11-02 2026-11-29',
      '2026-10-05 2026-11-01',
      '2026-10-02 2026-10-04',
    ]);
  });

  it('saves a year in parts when Garmin refuses a long period, and tries that only once', async () => {
    const answer = fakeGarmin();
    world.garmin = (request) => {
      const [from = '', to = ''] = request.url.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
      const days = (Date.parse(to) - Date.parse(from)) / DAY + 1;

      return request.url.includes('hrv/daily') && days > 28
        ? { status: 400, text: '' }
        : answer(request);
    };
    const { plugin } = await startWithKey({ howFarBack: '90' });
    await plugin.run('Sync now');

    expect(periods('hrv/daily')).toEqual([
      '2026-12-28 2026-12-30',
      '2026-10-02 2026-12-27',
      '2026-11-30 2026-12-27',
      '2026-11-02 2026-11-29',
      '2026-10-05 2026-11-01',
      '2026-10-02 2026-10-04',
    ]);
    expect(world.notices.at(-1)).toBe('Your Garmin data is up to date.');
  });

  it('reads only recent days when nothing is missing', async () => {
    const { plugin } = await startWithKey({ howFarBack: '30' });
    await plugin.run('Sync now');
    world.requests.length = 0;
    await plugin.run('Sync now');

    expect(periods()).toEqual(['2026-12-28 2026-12-30']);
  });

  it('asks again for days that were saved before they were final', async () => {
    const { plugin } = await startWithKey({ howFarBack: '30' });
    await plugin.run('Sync now');
    world.requests.length = 0;
    // No day is missing now, but 29 and 30 December were last read too early.
    vi.setSystemTime(new Date('2027-01-02T12:00:00Z'));
    await plugin.run('Sync now');

    expect(periods()).toEqual(['2026-12-31 2027-01-02', '2026-12-04 2026-12-30']);
  });

  it('fills the days of a break', async () => {
    const { plugin } = await startWithKey({ howFarBack: '30' });
    await plugin.run('Sync now');
    world.requests.length = 0;
    vi.setSystemTime(new Date('2027-01-11T12:00:00Z'));
    await plugin.run('Sync now');

    expect(periods()).toEqual(['2027-01-09 2027-01-11', '2026-12-13 2027-01-08']);
    expect(rawDays()).toHaveLength(42);

    world.requests.length = 0;
    await plugin.run('Sync now');
    expect(periods()).toEqual(['2027-01-09 2027-01-11']);
  });

  it('brings in the past of a metric that is turned on later', async () => {
    const { plugin, page } = await startWithKey({ howFarBack: '30', metrics: { hrv: false } });
    await plugin.run('Sync now');
    await page.change('Heart rate variability', true);
    await plugin.run('Sync now');

    expect(periods('hrv')).toEqual(['2026-12-28 2026-12-30', '2026-12-01 2026-12-27']);
  });

  it('asks once a day for older data that failed', async () => {
    world.garmin = fakeGarmin({ 'weight/range': { status: 500, text: '' } });
    const { plugin } = await startWithKey({ howFarBack: '30' });
    await plugin.run('Sync now');
    await plugin.run('Sync now');
    expect(periods()).toHaveLength(3);

    vi.setSystemTime(new Date(Date.now() + DAY));
    world.garmin = fakeGarmin();
    world.requests.length = 0;
    await plugin.run('Sync now');
    await plugin.run('Sync now');
    expect(periods()).toEqual([
      '2026-12-29 2026-12-31',
      '2026-12-02 2026-12-28',
      '2026-12-29 2026-12-31',
    ]);
  });

  it('keeps what it has when Garmin limits requests, then continues after an hour', async () => {
    const answer = fakeGarmin();
    world.garmin = (request) =>
      request.url.includes('2026-11-26') ? { status: 429, text: '' } : answer(request);
    const { plugin } = await startWithKey({ howFarBack: '90', syncIntervalHours: 0 });
    plugin.layoutReady();
    await plugin.run('Sync now');

    expect(rawDays()).toHaveLength(31);
    expect(world.notices).toEqual([
      expect.stringMatching(/^Wristlog sync paused \| .*saved\. Wristlog continues at about /),
    ]);
    expect(world.isProgressOpen).toBe(false);

    world.requests.length = 0;
    world.garmin = answer;
    await vi.advanceTimersByTimeAsync(HOUR - 1);
    expect(world.requests).toEqual([]);

    await vi.advanceTimersByTimeAsync(HOUR);
    expect(rawDays()).toHaveLength(90);
    expect(periods()).toEqual(['2026-12-28 2026-12-30', '2026-10-02 2026-11-29']);
  });

  it('waits as long as Garmin asks for', async () => {
    const answer = fakeGarmin();
    world.garmin = (request) =>
      request.url.includes('hrv')
        ? { status: 429, text: '', headers: { 'Retry-After': '600' } }
        : answer(request);
    const { plugin } = await startWithKey({ syncIntervalHours: 0 });
    plugin.layoutReady();
    await plugin.run('Sync now');
    world.garmin = answer;
    await vi.advanceTimersByTimeAsync(HOUR / 7);
    expect(world.files.size).toBe(0);

    await vi.advanceTimersByTimeAsync(HOUR / 12);
    expect(world.files.size).not.toBe(0);
  });

  it('keeps every finished detail when Garmin limits requests, and never asks for it again', async () => {
    const answer = fakeGarmin();
    const { plugin } = await startWithKey({ howFarBack: '90', syncIntervalHours: 0 });
    plugin.layoutReady();
    world.garmin = (request) =>
      request.url.includes('fitnessage/v2/2026-11-29')
        ? { status: 429, text: '' }
        : answer(request);
    await plugin.run('Sync now');

    const sundays = ['2026-12-30', '2026-12-27', '2026-12-20', '2026-12-13', '2026-12-06'];
    expect(periods('fitnessage')).toEqual([...sundays, '2026-11-29']);

    world.garmin = answer;
    world.requests.length = 0;
    await vi.advanceTimersByTimeAsync(2 * HOUR);

    // Only today again, then on from where it stopped. The other days are not read twice.
    expect(periods('fitnessage').slice(0, 3)).toEqual(['2026-12-30', '2026-11-29', '2026-11-22']);
    expect(periods()).toEqual(['2026-12-28 2026-12-30']);
  });

  it('reads the workouts of an activity that arrived after the first import of its day', async () => {
    const late = JSON.stringify([
      { activityId: 1, startTimeLocal: '2026-12-29 12:10:00' },
      { activityId: 7, startTimeLocal: '2026-12-29 20:00:00' },
    ]);
    const { plugin } = await startWithKey({ howFarBack: '30' });
    await plugin.run('Sync now');
    vi.setSystemTime(new Date('2027-01-05T12:00:00Z'));
    world.garmin = fakeGarmin({
      'search/activities': { status: 200, text: late },
      'activity/7/workouts': { status: 200, text: '[{"workoutName":"Evening run"}]' },
    });
    world.requests.length = 0;
    await plugin.run('Sync now');

    expect(daily()).toMatchObject({
      '2026-12-29': { activities: [{ workouts: ['Easy run'] }, { workouts: ['Evening run'] }] },
    });
    expect(world.requests.filter(({ url }) => url.includes('/workouts'))).toHaveLength(1);
  });

  it('does not read everything again because of a detail that failed', async () => {
    world.garmin = fakeGarmin({ 'fitnessage/v2/2026-12-20': { status: 500, text: '' } });
    const { plugin } = await startWithKey({ howFarBack: '30' });
    await plugin.run('Sync now');
    expect(world.notices).toEqual([
      'Wristlog could not read everything | Missing: fitness age (HTTP 500).',
    ]);

    world.requests.length = 0;
    vi.setSystemTime(new Date('2026-12-31T12:00:00Z'));
    await plugin.run('Sync now');

    expect(periods('fitnessage')).toContain('2026-12-20');
    // Only the usual three days. 28 December was read on the 30th, so it is final.
    expect(periods()).toEqual(['2026-12-29 2026-12-31']);
  });

  it('keeps finished details and retries failed ones when a day is read again', async () => {
    world.garmin = fakeGarmin({
      dailySleep: { status: 500, text: '' },
      'fitnessage/v2/2026-12-20': { status: 500, text: '' },
    });
    const { plugin } = await startWithKey({ howFarBack: '30' });
    await plugin.run('Sync now');
    world.garmin = fakeGarmin();
    world.requests.length = 0;
    vi.setSystemTime(new Date('2026-12-31T12:00:00Z'));
    await plugin.run('Sync now');

    // Sleep failed, so every day is read again, but of the details only the one that failed.
    expect(periods()).toHaveLength(2);
    expect(periods('fitnessage')).toEqual(['2026-12-31', '2026-12-20']);
  });

  it('stops saving when the plugin is turned off', async () => {
    const answer = fakeGarmin();
    const { plugin } = await startWithKey({ howFarBack: '90' });
    world.garmin = (request) => {
      if (request.url.includes('2026-11-26')) {
        plugin.unload();
      }

      return answer(request);
    };
    await plugin.run('Sync now');

    expect(rawDays()).toHaveLength(31);
  });

  it('goes back through everything until a year has no data', async () => {
    const { plugin } = await startWithKey({ howFarBack: 'everything' });
    await plugin.run('Sync now');

    // The last day with data is 29 December, so the empty year ends 365 days before it.
    const [oldest = ''] = rawDays();
    expect(oldest <= '2025-12-29' && oldest > '2025-11-29').toBe(true);
    expect(world.progress[0]).toBe('Importing from Garmin: 3 days');

    world.requests.length = 0;
    await plugin.run('Sync now');
    expect(periods()).toEqual(['2026-12-28 2026-12-30']);
  });
});

describe('dashboards', () => {
  const open = async (plugin: Plugin): Promise<HTMLElement> => {
    await plugin.run('Open dashboards');
    const element = plugin.leaves.at(-1)?.view?.contentEl;

    if (!element) {
      throw new Error('No tab was opened.');
    }

    return element;
  };
  const openWithData = async (
    settings: object = {},
  ): Promise<Started & { dashboard: HTMLElement }> => {
    const started = await startWithKey(settings);
    await started.plugin.run('Sync now');

    return { ...started, dashboard: await open(started.plugin) };
  };
  const settle = (): Promise<unknown> => vi.advanceTimersByTimeAsync(0);
  const textsOf = (page: HTMLElement, selector: string): string[] =>
    [...page.querySelectorAll(selector)].map(({ textContent }) => textContent ?? '');
  const titles = (page: HTMLElement): string[] => textsOf(page, '.wristlog-cards h3');
  const tabs = (page: HTMLElement): string[] => textsOf(page, 'nav button');
  /** Finds a button by its text or by its label for screen readers. */
  const press = async (page: HTMLElement, name: string): Promise<void> => {
    const button = [...page.querySelectorAll('button')].find(
      (other) => other.textContent === name || other.getAttribute('aria-label') === name,
    );

    if (!button) {
      throw new Error(`There is no button "${name}".`);
    }

    button.click();
    await settle();
  };
  const cardOf = (page: HTMLElement, title: string): Element => {
    const card = [...page.querySelectorAll('[data-card]')].find(
      (other) => other.querySelector('h3')?.textContent === title,
    );

    if (!card) {
      throw new Error(`There is no card "${title}".`);
    }

    return card;
  };
  /** The rows of a chart's table, without days that have no value. */
  const rows = (page: HTMLElement, title: string): string[][] =>
    [...cardOf(page, title).querySelectorAll('tbody tr')]
      .map((row) => [...row.querySelectorAll('td')].map(({ textContent }) => textContent ?? ''))
      .filter(([, ...values]) => values.some((value) => value !== '–'));
  const savedCards = (plugin: Plugin): unknown => {
    const { saved } = plugin;

    return typeof saved === 'object' && saved && 'dashboards' in saved ? saved.dashboards : null;
  };

  it('says what to do when there is no data, and updates after the import', async () => {
    const { plugin } = await startWithKey();
    const page = await open(plugin);
    expect(page.textContent).toContain('press Start import');

    await plugin.run('Sync now');
    await settle();

    expect(tabs(page)).toEqual(['Overview', 'Recovery', 'Activity', '+ New']);
    expect(titles(page)).toEqual([
      'Sleep',
      'Heart rate variability',
      'Resting heart rate',
      'Stress',
      'Body Battery, highest',
      'Steps',
      'Intensity minutes',
      'Training time',
    ]);
    expect(cardOf(page, 'Training time').textContent).toContain('30 min');
    expect(page.textContent).toContain('Data source: Garmin');
    expect(textsOf(page, 'footer a')).toEqual(['Report a bug', 'Contact']);
  });

  it('shows only metrics that are on, in the chosen units', async () => {
    const { page: settings, dashboard } = await openWithData();
    await press(dashboard, 'Activity');
    await press(dashboard, '30 days');
    expect(rows(dashboard, 'Distance')).toContainEqual(['Dec 28', '5 km']);

    await settings.change('Units', 'imperial');
    await settings.change('Steps', false);
    await settle();

    expect(titles(dashboard)).not.toContain('Steps');
    expect(rows(dashboard, 'Distance')).toContainEqual(['Dec 28', '3.1 mi']);
  });

  it('describes a chart without an aria-label, which Obsidian shows as a tooltip over it', async () => {
    const { dashboard } = await openWithData();
    const chart = cardOf(dashboard, 'Steps').querySelector('canvas');

    expect(chart?.textContent).toBe('Steps. So far today: 0');
    expect(chart?.closest('[aria-label]')).toBeNull();
  });

  it('has its colors before Obsidian loads the styles, and follows the theme', async () => {
    const { plugin, dashboard } = await openWithData();
    const blue = (): string => dashboard.style.getPropertyValue('--wristlog-blue');
    expect(blue()).toBe('#257de0');

    document.body.classList.add('theme-dark');
    await plugin.run('Sync now');
    await settle();
    document.body.classList.remove('theme-dark');

    expect(blue()).toBe('#338ced');
  });

  it('shows the numbers of every day in a week', async () => {
    const { dashboard } = await openWithData();
    await press(dashboard, '7 days');

    expect(rows(dashboard, 'Training time')).toContainEqual(['Dec 29', '30 min']);
    expect(rows(dashboard, 'Steps')).toEqual([
      ['Dec 30', '0', '–'],
      ['Dec 29', '9,000', '8,000'],
    ]);
    expect(rows(dashboard, 'Heart rate variability')).toEqual([
      ['Dec 29', '60 ms', '50 ms', '70 ms'],
    ]);
  });

  it('saves hidden, added and moved cards, and shows them after a restart', async () => {
    const { plugin, dashboard } = await openWithData();
    await press(dashboard, 'Recovery');
    await press(dashboard, 'Customize');
    await press(dashboard, 'Hide Stress');
    await press(dashboard, '+ Steps');
    cardOf(dashboard, 'Steps')
      .querySelector('.wristlog-grip')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await settle();

    const expected = [
      'Sleep',
      'Heart rate variability',
      'Resting heart rate',
      'Body Battery, highest',
      'Respiration',
      'Steps',
      'Blood oxygen',
    ];
    expect(titles(dashboard)).toEqual(expected);

    const restarted = await startPlugin(plugin.saved);
    const page = await open(restarted.plugin);
    await press(page, 'Recovery');
    expect(titles(page)).toEqual(expected);
  });

  it('shows a change at once, without waiting until it is saved', async () => {
    const { dashboard } = await openWithData();
    await press(dashboard, 'Customize');
    dashboard.querySelector<HTMLElement>('[aria-label="Hide Sleep"]')?.click();

    expect(titles(dashboard)).not.toContain('Sleep');
  });

  it('moves a card by dragging it over another one', async () => {
    const { dashboard } = await openWithData();
    await press(dashboard, 'Customize');
    const pointer = (type: string, clientX: number): PointerEvent =>
      new PointerEvent(type, { clientX, clientY: 0, button: 0, bubbles: true });
    const drag = async (from: Element, over: Element | null, end: Event): Promise<void> => {
      document.elementFromPoint = () => over;
      from.dispatchEvent(pointer('pointerdown', 0));
      document.dispatchEvent(pointer('pointermove', 50));
      document.dispatchEvent(end);
      await settle();
    };

    await drag(cardOf(dashboard, 'Steps'), cardOf(dashboard, 'Sleep'), pointer('pointerup', 50));
    expect(titles(dashboard).slice(0, 2)).toEqual(['Steps', 'Sleep']);

    const escape = new KeyboardEvent('keydown', { key: 'Escape' });
    await drag(cardOf(dashboard, 'Sleep'), cardOf(dashboard, 'Steps'), escape);
    expect(titles(dashboard).slice(0, 2)).toEqual(['Steps', 'Sleep']);

    const added = [...dashboard.querySelectorAll('.wristlog-panel button')].find(
      ({ textContent }) => textContent === '+ Weight',
    );
    expect(added).toBeDefined();

    if (added) {
      await drag(added, null, pointer('pointerup', 50));
      expect(titles(dashboard)).not.toContain('Weight');
      await drag(added, cardOf(dashboard, 'Steps'), pointer('pointerup', 50));
    }

    expect(titles(dashboard).slice(0, 3)).toEqual(['Weight', 'Steps', 'Sleep']);
  });

  it('makes, renames and deletes dashboards', async () => {
    const { plugin, dashboard } = await openWithData();
    await press(dashboard, '+ New');
    await press(dashboard, 'Body');
    expect(titles(dashboard)).toContain('Weight');

    const name = dashboard.querySelector('input');
    expect(name?.value).toBe('Body');

    if (name) {
      name.value = 'Me';
      name.dispatchEvent(new Event('change', { bubbles: true }));
      await settle();
    }

    expect(tabs(dashboard)).toEqual(['Overview', 'Recovery', 'Activity', 'Me', '+ New']);

    await press(dashboard, 'Delete dashboard');
    expect(savedCards(plugin)).toHaveLength(4);
    await press(dashboard, 'Click again to delete');
    expect(savedCards(plugin)).toHaveLength(3);
    expect(tabs(dashboard)).toEqual(['Overview', 'Recovery', 'Activity', '+ New']);
  });

  it('keeps a card whose metric is off, and ignores one it does not know', async () => {
    const { page: settings, dashboard } = await openWithData({
      dashboards: [{ name: 'Mine', cards: ['steps', 'fromTheFuture', 'sleep', 'hrv'] }],
      metrics: { steps: false },
    });
    expect(titles(dashboard)).toEqual(['Sleep', 'Heart rate variability']);

    await press(dashboard, 'Customize');
    await press(dashboard, 'Hide Sleep');
    await settings.change('Steps', true);
    await settle();

    expect(titles(dashboard)).toEqual(['Heart rate variability', 'Steps']);
  });

  it('shows a card without any data only while customizing', async () => {
    const { dashboard } = await openWithData({
      dashboards: [{ name: 'Mine', cards: ['cyclingVo2Max', 'steps'] }],
    });
    expect(titles(dashboard)).toEqual(['Steps']);

    await press(dashboard, 'Customize');
    expect(titles(dashboard)).toEqual(['VO2 max, cycling', 'Steps']);
  });

  describe('on a second device', () => {
    const sleepOf = (minutes: number): string =>
      JSON.stringify({ schemaVersion: 1, days: { '2026-12-30': { sleepMinutes: minutes } } });
    const openSecond = async (): Promise<Started & { dashboard: HTMLElement }> => {
      world.files.set(DAILY, sleepOf(420));
      // The settings arrive through Obsidian Sync, but the key never does.
      world.secrets.clear();
      const started = await startWithKey();
      started.plugin.layoutReady();

      return { ...started, dashboard: await open(started.plugin) };
    };

    it('shows data that another device imported, without asking Garmin', async () => {
      const { plugin, dashboard } = await openSecond();
      expect(cardOf(dashboard, 'Sleep').textContent).toContain('7 h 0 min');

      plugin.receiveFile(DAILY, sleepOf(480));
      await vi.advanceTimersByTimeAsync(1000);

      expect(cardOf(dashboard, 'Sleep').textContent).toContain('8 h 0 min');
      expect(world.requests).toEqual([]);
    });

    it('takes over dashboards that were changed there instead of overwriting them', async () => {
      const { plugin, page, dashboard } = await openSecond();
      const dashboards = [{ name: 'From Linux', cards: ['sleep'] }];
      plugin.saved = { ...Object(plugin.saved), dashboards };
      await plugin.onExternalSettingsChange?.();
      await settle();
      expect(tabs(dashboard)).toEqual(['From Linux', '+ New']);

      await page.change('Units', 'imperial');
      expect(savedCards(plugin)).toEqual(dashboards);
    });

    it('moves on when a new day starts', async () => {
      const { dashboard } = await openSecond();
      expect(dashboard.querySelector('header')?.textContent).toContain('Dec 30');

      await vi.advanceTimersByTimeAsync(24 * HOUR);

      expect(dashboard.querySelector('header')?.textContent).toContain('Dec 31');
    });
  });

  it('opens only one tab', async () => {
    const { plugin } = await startWithKey();
    await open(plugin);
    await open(plugin);

    expect(plugin.leaves).toHaveLength(1);
  });

  it('names a damaged file', async () => {
    world.files.set(DAILY, '{"days":');
    const { plugin } = await startWithKey();

    expect((await open(plugin)).textContent).toContain(`${DAILY} is damaged`);
  });
});

describe('widgets in notes', () => {
  const settle = (): Promise<unknown> => vi.advanceTimersByTimeAsync(0);

  const show = async (plugin: Plugin, text: string): Promise<string> => {
    const note = plugin.openNote('wristlog', text);
    await settle();

    return note.containerEl.textContent ?? '';
  };

  /** Clicks a button in the open window by the start of its text or its label. */
  const press = async (name: string): Promise<void> => {
    const button = [...(world.window?.contentEl.querySelectorAll('button') ?? [])].find((other) =>
      (other.getAttribute('aria-label') ?? other.textContent ?? '').startsWith(name),
    );

    if (!button) {
      throw new Error(`The window has no button "${name}".`);
    }

    button.click();
    await settle();
  };
  const stage = (): string =>
    world.window?.contentEl.querySelector('.wristlog-stage')?.textContent ?? '';

  it('shows today and updates after a sync', async () => {
    const { plugin } = await startWithKey();
    const note = plugin.openNote('wristlog', 'card: Steps');
    await settle();
    expect(note.containerEl.textContent).toContain('No value for today yet');

    await plugin.run('Sync now');
    await settle();

    expect(note.containerEl.textContent).toContain('So far today');
  });

  it('keeps showing the day of an old note', async () => {
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');

    const text = await show(plugin, 'card: sleep\ndate: 2026-12-29');

    expect(text).toContain('Dec 29');
    expect(text).toContain('7 h 30 min');
  });

  it('shows a period with its numbers', async () => {
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');

    expect(await show(plugin, 'card: steps\nperiod: 7 days')).toContain('Show numbers');
  });

  it('shows every kind of widget', async () => {
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');

    expect(await show(plugin, 'widget: workouts\nperiod: week')).toContain('1 × Running');
    expect(await show(plugin, 'widget: worth a look')).toContain('Nothing stands out.');
    expect(await show(plugin, 'widget: what changed')).toContain('Last 30 days');
    expect(
      await show(plugin, 'widget: own card\ntitle: Mine\nvalues: Steps, Running distance'),
    ).toContain('Mine');
  });

  it('says what is wrong instead of showing nothing', async () => {
    const { plugin } = await startWithKey({ metrics: { sleep: false } });

    expect(await show(plugin, 'card: mood')).toContain('Wristlog: There is no card "mood".');
    expect(await show(plugin, 'card: sleep')).toBe('Wristlog: This metric is off in the settings.');
  });

  it('stops when the note is closed', async () => {
    const { plugin } = await startWithKey();
    const note = plugin.openNote('wristlog', 'card: steps');
    note.unload();
    await settle();
    await plugin.run('Sync now');
    await settle();

    expect(note.containerEl.textContent).toBe('');
  });

  it('inserts what the window shows, for metrics that are on', async () => {
    const { plugin } = await startWithKey({ metrics: { hrv: false } });
    await plugin.run('Sync now');
    const note = plugin.runInNote('Insert widget', '# Any note\nHow I train: ');
    await settle();
    expect(world.window?.title).toBe('Insert widget');
    expect(world.window?.contentEl.textContent).not.toContain('Heart rate variability');

    await press('Resting heart rate');
    await press('30 days');
    expect(stage()).toContain('Resting heart rate');
    expect(stage()).toContain('Last 30 days');
    await press('Insert');

    expect(world.window).toBeNull();
    expect(note.text()).toBe(
      '# Any note\nHow I train: \n```wristlog\ncard: Resting heart rate\nperiod: 30 days\n```\n',
    );
    const [, block = ''] = /```wristlog\n([^`]*)```/.exec(note.text()) ?? [];
    expect(await show(plugin, block)).toContain('Resting heart rate');
  });

  it('makes a card of the values a person picks', async () => {
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');
    const note = plugin.runInNote('Insert widget', '');
    await settle();

    await press('Remove Stress');
    await press('+ Add value');
    await press('Running distance');
    await press('Insert');

    expect(note.text()).toContain('values: Sleep score, Overnight HRV, Running distance');
  });

  it('makes a widget static, for earlier days too', async () => {
    const { plugin } = await startWithKey();
    const note = plugin.runInNote('Insert widget', '');
    await settle();
    await press('Week');
    await press('Static');
    await press('Earlier');
    expect(stage()).toContain('Dec 21 – Dec 27');
    await press('Insert');

    expect(note.text()).toContain('period: week\ndate: 2026-12-23');
  });

  it('never offers a day alone for what changed', async () => {
    const { plugin } = await startWithKey();
    const note = plugin.runInNote('Insert widget', '');
    await settle();
    await press('Day');
    await press('What changed');
    await expect(press('Day')).rejects.toThrow('no button');
    await press('Insert');

    expect(note.text()).toContain('widget: what changed\nperiod: 30 days');
  });

  describe('the pencil', () => {
    const NOTE = 'Before\n```wristlog\ncard: Steps\nperiod: 7 days\n```\nAfter';

    /** Opens the window for the widget in the note and changes its period. */
    const edit = async (section: { lineStart: number; lineEnd: number } | null): Promise<void> => {
      const { plugin } = await startWithKey();
      world.files.set('Note.md', NOTE);
      const widget = plugin.openNote(
        'wristlog',
        'card: Steps\nperiod: 7 days',
        section && { text: NOTE, ...section },
      );
      await settle();
      widget.containerEl.querySelector<HTMLButtonElement>('.wristlog-edit')?.click();
      await settle();
    };

    it('changes the widget in its place', async () => {
      await edit({ lineStart: 1, lineEnd: 4 });
      expect(world.window?.title).toBe('Edit widget');
      await press('Month');
      await press('Save');

      expect(world.files.get('Note.md')).toBe(
        'Before\n```wristlog\ncard: Steps\nperiod: month\n```\nAfter',
      );
      expect(world.notices).toEqual([]);
    });

    it('never overwrites a note that has changed in the meantime', async () => {
      await edit({ lineStart: 1, lineEnd: 4 });
      const changed = `A new first line\n${NOTE}`;
      world.files.set('Note.md', changed);
      await press('Month');
      await press('Save');

      expect(world.files.get('Note.md')).toBe(changed);
      expect(world.notices.at(-1)).toContain('was not saved');
    });

    it('says so where Obsidian does not know the place', async () => {
      await edit(null);

      expect(world.window).toBeNull();
      expect(world.notices.at(-1)).toContain('Edit its code block instead');
    });
  });
});

describe('hostile or broken input', () => {
  const activitiesOf = (day: string): unknown => {
    const file: unknown = JSON.parse(world.files.get(`Wristlog/raw/2026/${day}.json`) ?? '{}');

    return typeof file === 'object' && file && 'responses' in file
      ? (file.responses as { activities?: unknown }).activities
      : undefined;
  };

  it.each([
    ['a moved address', { status: 404, text: '' }],
    ['an empty answer', { status: 200, text: '' }],
    ['null', { status: 200, text: 'null' }],
  ])('keeps saved activities after %s, and says so', async (_, answer) => {
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');
    expect(activitiesOf('2026-12-29')).toHaveLength(1);

    world.garmin = fakeGarmin({ 'search/activities': answer });
    await plugin.run('Sync now');

    expect(activitiesOf('2026-12-29')).toHaveLength(1);
    expect(world.notices.at(-1)).toContain('activities (unexpected answer: no list)');
  });

  it('logs in again once when the token stops working', async () => {
    const { plugin } = await startWithKey();
    const garmin = fakeGarmin();
    let rejections = 1;
    world.garmin = (request) => {
      if (request.url.includes('hrv/daily') && rejections > 0) {
        rejections -= 1;

        return { status: 401, text: '' };
      }

      return garmin(request);
    };

    await plugin.run('Sync now');

    expect(world.notices.at(-1)).toBe('Your Garmin data is up to date.');
    expect(world.requests.filter(({ method }) => method === 'POST')).toHaveLength(2);
  });

  it('stops at once when the key is rejected during a sync', async () => {
    const { plugin } = await startWithKey({ howFarBack: '90' });
    const garmin = fakeGarmin();
    let logins = 0;
    world.garmin = (request) => {
      logins += request.method === 'POST' ? 1 : 0;

      return logins > 1 || request.url.includes('hrv/daily')
        ? { status: 401, text: '' }
        : garmin(request);
    };

    await plugin.run('Sync now');

    expect(world.notices.at(-1)).toContain('Garmin did not accept your personal API key');
    expect(world.requests.length).toBeLessThan(10);
  });

  /** Changes a saved older day, so that the next sync reads only its details again. */
  const changeOlderDay = async (changes: object, name = '2026-12-10'): Promise<Plugin> => {
    const { plugin } = await startWithKey({ howFarBack: '90' });
    await plugin.run('Sync now');
    const saved: unknown = JSON.parse(world.files.get('Wristlog/raw/2026/2026-12-10.json') ?? '');
    world.files.set(
      `Wristlog/raw/2026/${name}.json`,
      JSON.stringify({
        ...Object(saved),
        metrics: METRICS.map(({ id }) => id).filter((id) => id !== 'workouts'),
        ...changes,
      }),
    );

    return plugin;
  };

  it('writes a raw file only to its own place, whatever day is written in it', async () => {
    const plugin = await changeOlderDay({ day: '2026-12-10 (/../../../../.obsidian/app' });

    await plugin.run('Sync now');

    expect([...world.files.keys()].filter((name) => name.includes('..'))).toEqual([]);
    expect(world.files.get('Wristlog/raw/2026/2026-12-10.json')).toContain('"day": "2026-12-10"');
  });

  it('ignores files that are named after impossible days', async () => {
    const plugin = await changeOlderDay({ day: '2026-12-00' }, '2026-12-00');

    await plugin.run('Sync now');

    expect(world.notices.at(-1)).toBe('Your Garmin data is up to date.');
  });

  it('saves an original file only if it is a zip', async () => {
    const { plugin } = await startWithKey({ metrics: { originalFiles: true } });
    world.garmin = fakeGarmin({ 'files/activity': { status: 200, text: '<html>Sorry</html>' } });

    await plugin.run('Sync now');

    expect([...world.files.keys()].some((name) => name.endsWith('.zip'))).toBe(false);
    expect(world.notices.at(-1)).toContain('original activity file (unexpected answer: no zip)');
  });

  it('never shows where files are on the computer', async () => {
    const { plugin } = await startWithKey();
    const set = vi.spyOn(world.files, 'set').mockImplementation(() => {
      throw Object.assign(new Error('EACCES: permission denied, open /Users/someone/vault'), {
        code: 'EACCES',
      });
    });

    await plugin.run('Sync now');
    set.mockRestore();

    expect(world.notices.at(-1)).toBe(
      'Wristlog could not finish | Something unexpected went wrong (EACCES).',
    );
  });

  it('waits a day at most, whatever Garmin asks for', async () => {
    const { plugin } = await startWithKey();
    world.garmin = () => ({ status: 429, text: '', headers: { 'Retry-After': '1e300' } });

    await plugin.run('Sync now');

    expect(world.notices.at(-1)).not.toContain('Invalid');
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

  it('removes only people from files that an older version saved', async () => {
    const { plugin } = await startWithKey({ metrics: { activityLocation: true } });
    await plugin.run('Sync now');
    const clean = world.files.get(RAW) ?? '';
    const old = clean.replace(
      '"activityId": 1,',
      `"activityId": 1,
      "ownerFullName": "Sample Person",
      "ownerProfileImageUrlSmall": "https://photos.test/small",
      "comments": [{ "comment": "Sample praise" }],`,
    );
    world.files.set(RAW, old);
    expect(old).toMatch(PEOPLE);

    await plugin.run('Rebuild daily files from saved data');

    expect(world.files.get(RAW)).toBe(clean);
    expect(clean).toContain('Sample Town');
  });

  it('leaves raw files alone when there is nothing to remove', async () => {
    const { plugin } = await startWithKey();
    await plugin.run('Sync now');
    const compact = JSON.stringify(JSON.parse(world.files.get(RAW) ?? ''));
    world.files.set(RAW, compact);

    await plugin.run('Rebuild daily files from saved data');

    expect(world.files.get(RAW)).toBe(compact);
  });
});
