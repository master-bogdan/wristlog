import type { Activity, MetricId } from '#modules/metrics';

import type { CardDefinition, DaysByDate, Units } from '../types/card.types.ts';
import {
  formatDecimal,
  formatHours,
  formatWhole,
  MINUTES_PER_HOUR,
} from '../utils/formats.utils.ts';
import { cardDefinitions, field, UNITS } from './card-definitions.service.ts';
import {
  activitiesOf,
  addUp,
  type AmountOf,
  isCommonSport,
  sportName,
  sportOf,
} from './sports.service.ts';

export type ValueDefinition = CardDefinition & { group: string };

/** Enough to name a value and to know if it can be offered. */
export type ValueName = Pick<ValueDefinition, 'id' | 'title' | 'group' | 'metric'>;

const ALL_SPORTS = 'All sports';

type OtherValue = Omit<ValueDefinition, 'group'>;

const line = (id: string, title: string, metric: MetricId): Omit<OtherValue, 'unit'> => ({
  id,
  title,
  metric,
  form: 'line',
  valueOf: field(id),
  format: formatWhole,
  suffix: '',
});
const bars = (id: string, title: string, metric: MetricId): Omit<OtherValue, 'unit'> => ({
  ...line(id, title, metric),
  form: 'bars',
});
/** Minutes in the files, hours for people. */
const time = (id: string, title: string): OtherValue => ({
  ...bars(id, title, 'sleep'),
  unit: 'Hours',
  valueOf: field(id, 1 / MINUTES_PER_HOUR),
  format: formatHours,
});

const BEATS = { unit: 'Beats per minute', suffix: ' bpm' };
const BREATHS = { unit: 'Breaths per minute', suffix: ' per min' };
const ENERGY = { unit: 'Kilocalories per day', suffix: ' kcal', changesDuringDay: true };
const EXERCISE = { unit: 'Minutes', suffix: ' min', isTotal: true };
const GRAMS = { unit: 'Grams per day', suffix: ' g', changesDuringDay: true };
const TOO_LITTLE = { range: 'last 60 days', watchFor: 'low' } as const;
const TOO_MUCH = { range: 'last 60 days', watchFor: 'high' } as const;

/** Values without a card of their own, by group. */
const OTHER_VALUES: Record<string, readonly OtherValue[]> = {
  Sleep: [
    { ...line('sleepScore', 'Sleep score', 'sleep'), unit: '0 to 100', ...TOO_LITTLE },
    { ...time('sleepMinutes', 'Time asleep'), ...TOO_LITTLE },
    time('deepSleepMinutes', 'Deep sleep'),
    time('lightSleepMinutes', 'Light sleep'),
    time('remSleepMinutes', 'REM sleep'),
    {
      ...bars('awakeMinutes', 'Time awake at night', 'sleep'),
      unit: 'Minutes',
      suffix: ' min',
    },
    { ...time('sleepNeedMinutes', 'Sleep need'), metric: 'sleepNeed' },
  ],
  Heart: [
    { ...line('weeklyHrv', '7-day HRV', 'hrv'), unit: 'Milliseconds', suffix: ' ms' },
    { ...line('overnightHeartRate', 'Overnight heart rate', 'heartRate'), ...BEATS, ...TOO_MUCH },
    { ...line('lowestHeartRate', 'Lowest heart rate', 'heartRate'), ...BEATS },
    { ...line('highestHeartRate', 'Highest heart rate', 'heartRate'), ...BEATS },
  ],
  Recovery: [
    {
      ...line('lowestBodyBattery', 'Lowest Body Battery', 'bodyBattery'),
      unit: '0 to 100',
      changesDuringDay: true,
    },
    {
      ...line('lowestBloodOxygen', 'Lowest blood oxygen', 'bloodOxygen'),
      unit: 'Percent, during sleep',
      suffix: '%',
    },
    {
      ...line('respiration', 'Daily respiration', 'respiration'),
      ...BREATHS,
      changesDuringDay: true,
    },
    { ...line('lowestRespiration', 'Lowest respiration', 'respiration'), ...BREATHS },
    { ...line('highestRespiration', 'Highest respiration', 'respiration'), ...BREATHS },
  ],
  Movement: [
    {
      ...bars('floorsDescended', 'Floors descended', 'floors'),
      unit: 'Per day',
      changesDuringDay: true,
    },
    { ...bars('activeCalories', 'Active calories', 'calories'), ...ENERGY },
    { ...bars('restingCalories', 'Resting calories', 'calories'), ...ENERGY },
    {
      ...bars('moderateIntensityMinutes', 'Moderate minutes', 'intensityMinutes'),
      ...EXERCISE,
    },
    {
      ...bars('vigorousIntensityMinutes', 'Vigorous minutes', 'intensityMinutes'),
      ...EXERCISE,
    },
  ],
  Body: [
    {
      ...line('achievableFitnessAge', 'Achievable fitness age', 'fitnessAge'),
      unit: 'Years',
      format: formatDecimal,
      isOccasional: true,
    },
    { ...bars('proteinGrams', 'Protein', 'foodLogs'), ...GRAMS },
    { ...bars('carbohydrateGrams', 'Carbohydrates', 'foodLogs'), ...GRAMS },
    { ...bars('fatGrams', 'Fat', 'foodLogs'), ...GRAMS },
  ],
};

/** Values that already have a card. Commas separate names in a note, so some are named here. */
const FROM_CARDS: Record<string, { group: string; id?: string; title?: string }> = {
  hrv: { group: 'Heart', title: 'Overnight HRV' },
  restingHeartRate: { group: 'Heart' },
  stress: { group: 'Recovery' },
  bodyBattery: { group: 'Recovery', title: 'Highest Body Battery' },
  bloodOxygen: { group: 'Recovery' },
  respiration: { group: 'Recovery', id: 'overnightRespiration', title: 'Overnight respiration' },
  steps: { group: 'Movement' },
  floors: { group: 'Movement' },
  calories: { group: 'Movement' },
  weight: { group: 'Body' },
  runningVo2Max: { group: 'Body', title: 'Running VO2 max' },
  cyclingVo2Max: { group: 'Body', title: 'Cycling VO2 max' },
  fitnessAge: { group: 'Body' },
  hydration: { group: 'Body' },
  caloriesEaten: { group: 'Body' },
};

/** Count, time and distance of one sport, or of all of them together. */
const sportValues = (sport: string, units: Units): ValueDefinition[] => {
  const { distance } = UNITS[units];
  const isAll = sport === ALL_SPORTS;
  const amount = (amountOf: AmountOf): Pick<ValueDefinition, 'valueOf'> => ({
    valueOf: (day) => {
      const isPart = (activity: Activity): boolean => isAll || sportOf(activity) === sport;

      return Array.isArray(day.activities)
        ? addUp(activitiesOf(day).filter(isPart), amountOf)
        : null;
    },
  });
  const [count, timeName, distanceName] = isAll
    ? ['Workouts', 'Training time', 'Training distance']
    : [`${sport} workouts`, `${sport} time`, `${sport} distance`];
  const shared = (title = ''): Omit<ValueDefinition, 'unit'> => ({
    ...bars(title, title, 'activities'),
    group: 'Sports',
    isTotal: true,
  });

  return [
    { ...shared(count), unit: 'Number', ...amount(() => 1) },
    {
      ...shared(timeName),
      unit: 'Hours',
      format: formatHours,
      ...amount(({ minutes = 0 }) => minutes / MINUTES_PER_HOUR),
    },
    {
      ...shared(distanceName),
      unit: distance.name,
      format: formatDecimal,
      suffix: distance.suffix,
      ...amount(({ distanceKm = 0 }) => distanceKm * distance.perKilometer),
    },
  ];
};

/** Every value for a person's own card. The sports are the ones in the given days. */
export const valueDefinitions = (days: DaysByDate, units: Units): ValueDefinition[] => {
  const cards = cardDefinitions(days, units).flatMap((card) => {
    const { [card.id]: found } = FROM_CARDS;

    return found ? [{ ...card, ...found }] : [];
  });
  const inGroup = (group: string): ValueDefinition[] => [
    ...cards.filter((card) => card.group === group),
    ...(OTHER_VALUES[group] ?? []).map((other) => ({ ...other, group })),
  ];
  const sports = [...new Set(Object.values(days).flatMap(activitiesOf).map(sportOf))].sort();

  return [
    ...['Sleep', 'Heart', 'Recovery', 'Movement'].flatMap(inGroup),
    ...[ALL_SPORTS, ...sports].flatMap((sport) => sportValues(sport, units)),
    ...inGroup('Body'),
  ];
};

const SPORT_VALUE = /^(.+) (?:workouts|time|distance)$/i;

/** The values of a sport that isn't in the days, for example because it was long ago. */
export const valuesOfSport = (id: string, units: Units): ValueDefinition[] => {
  const [, words] = SPORT_VALUE.exec(id) ?? [];

  return words ? sportValues(sportName(words), units) : [];
};

/** False for a name such as "Sleep time", which only looks like the value of a sport. */
export const isSportValue = (name: string): boolean => {
  const [, words = ''] = SPORT_VALUE.exec(name) ?? [];
  const others = valueDefinitions({}, 'metric').filter(({ group }) => group !== 'Sports');
  const isOther = others.some(({ title }) => title.toLowerCase().includes(words.toLowerCase()));

  return words !== '' && (isCommonSport(sportName(words)) || !isOther);
};
