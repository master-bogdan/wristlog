import type { world } from './obsidian.ts';

/** Made-up answers in the shape Garmin documents. The numbers describe nobody. */
const ANSWERS: Record<string, unknown> = {
  dailysummaries: {
    data: [
      {
        calendarDate: '2026-12-29',
        movement: {
          steps: { value: 9000, goal: 8000 },
          floorsAscended: { value: 12, goal: 10 },
          floorsDescended: { value: 10 },
        },
        calories: { burnedTotal: 2400, burnedActive: 600, burnedResting: 1800 },
        intensityMinutes: { moderate: 20, vigorous: 15, goal: 150 },
        respiration: { avgValue: 14, minValue: 10, maxValue: 20 },
        heartRate: { restingValue: 50, minValue: 45, maxValue: 140 },
        stress: { avgLevel: 30 },
        bodyBattery: { minValue: 20, maxValue: 90 },
      },
      { calendarDate: '2026-12-30', movement: { steps: { value: 0 } }, stress: { avgLevel: -1 } },
    ],
  },
  dailySleepSummariesByDate: [
    {
      calendarDate: '2026-12-29',
      sleepTimeSeconds: 27_000,
      deepSleepSeconds: 5400,
      avgHeartRate: 52,
      averageSpO2Value: 95,
      averageRespirationValue: 13,
      sleepNeed: { actual: 480 },
      sleepScores: { overall: { value: 80 } },
    },
  ],
  'hrv/daily': {
    hrvSummaries: [
      {
        calendarDate: '2026-12-29',
        lastNightAvg: 60,
        weeklyAvg: 58,
        status: 'BALANCED',
        baseline: { balancedLow: 50, balancedUpper: 70 },
      },
    ],
  },
  'hydration/daily': [{ calendarDate: '2026-12-29', valueInML: 2000 }],
  'weight/range': {
    dailyWeightSummaries: [{ summaryDate: '2026-12-29', latestWeight: { weight: 70_500 } }],
  },
  'maxmet/daily': [{ generic: { calendarDate: '2026-12-29', vo2MaxPreciseValue: 45.2 } }],
  'search/activities': [
    {
      activityId: 1,
      activityName: 'Lunch run',
      activityType: { typeKey: 'running' },
      startTimeLocal: '2026-12-29 12:10:00',
      duration: 1799.6,
      distance: 5012.3,
      averageHR: 150,
      calories: 400,
      hrTimeInZone_1: 300,
      hrTimeInZone_2: 900,
      hrTimeInZone_3: 600,
      startLatitude: 12.34,
      startLongitude: 56.78,
      locationName: 'Sample Town',
      ownerId: 7,
      ownerDisplayName: 'sample-person',
      ownerFullName: 'Sample Person',
      ownerProfileImageUrlSmall: 'https://photos.test/small',
      ownerProfileImageUrlMedium: 'https://photos.test/medium',
      ownerProfileImageUrlLarge: 'https://photos.test/large',
      comments: [{ authorFullName: 'Sample Friend', comment: 'Sample praise' }],
      activityLikeAuthors: [{ fullname: 'Sample Friend' }],
      activityLikeDisplayNames: ['sample-friend'],
      activityLikeFullNames: ['Sample Friend'],
      activityLikeProfileImageUrls: ['https://photos.test/friend'],
    },
  ],
  'activity/1/workouts': [{ index: 0, workoutName: 'Easy run' }],
  'files/activity/1': 'PK made-up zip',
  // Garmin documents a list, but sends an object.
  'fitnessage/v2/2026-12-30': { fitnessAge: 30.04, achievableFitnessAge: 28 },
  'heartRateZones/v2': [
    { sport: 'RUNNING', zone1Floor: 1 },
    { sport: 'DEFAULT', zone1Floor: 100, zone2Floor: 120, zone3Floor: 140 },
  ],
  'food/logs/2026-12-29': {
    dailyNutritionContent: { calories: 2100, protein: 90, carbs: 250, fat: 70 },
  },
  'food/logs/2026-12-30': { dailyNutritionContent: { calories: 0, protein: 0, carbs: 0, fat: 0 } },
  'menstrualcycle/dayview/2026-12-29': { daySummary: { dayInCycle: 5, currentPhase: 2 } },
};

type Garmin = typeof world.garmin;
type Overrides = Record<string, ReturnType<Garmin>>;

export const VALID_KEY = 'made-up-key';
const TOKEN = 'made-up-token';

/** Answers like Garmin. `overrides` replaces the answer of a path that contains the given text. */
export const fakeGarmin =
  (overrides: Overrides = {}): Garmin =>
  ({ method, url, headers }) => {
    if (method === 'POST') {
      const isValid = headers.Authorization === `ApiKey ${VALID_KEY}`;

      return isValid ? { status: 200, text: TOKEN } : { status: 401, text: '' };
    }

    if (headers.Authorization !== `Bearer ${TOKEN}`) {
      return { status: 401, text: '' };
    }

    const override = Object.entries(overrides).find(([part]) => url.includes(part));
    const answer = Object.entries(ANSWERS).find(([part]) => url.includes(part));

    const body = answer?.[1] ?? null;

    return (
      override?.[1] ?? {
        status: 200,
        // A file comes as it is.
        text: typeof body === 'string' ? body : JSON.stringify(body),
      }
    );
  };
