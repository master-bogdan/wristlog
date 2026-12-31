import type { CardDefinition, DaysByDate, Units, ValueOf } from '../types/card.types.ts';
import {
  formatDecimal,
  formatHours,
  formatWhole,
  MINUTES_PER_HOUR,
} from '../utils/formats.utils.ts';
import { bySport } from './sports.service.ts';

export const UNITS = {
  metric: {
    distance: { name: 'Kilometers', suffix: ' km', perKilometer: 1 },
    weight: { name: 'Kilograms', suffix: ' kg', perKilogram: 1 },
    volume: { name: 'Liters', suffix: ' l', perMilliliter: 0.001 },
  },
  imperial: {
    distance: { name: 'Miles', suffix: ' mi', perKilometer: 0.621371 },
    weight: { name: 'Pounds', suffix: ' lb', perKilogram: 2.204623 },
    volume: { name: 'Fluid ounces', suffix: ' fl oz', perMilliliter: 0.033814 },
  },
} satisfies Record<Units, object>;

/** Reads one number of a day by its name in the daily files. */
export const field =
  (name: string, factor = 1): ValueOf =>
  (day) => {
    const value = day[name];

    return typeof value === 'number' ? value * factor : null;
  };

const hours = (name: string): ValueOf => field(name, 1 / MINUTES_PER_HOUR);

/** Garmin counts a vigorous minute twice towards the weekly goal. */
const intensityMinutes: ValueOf = (day) => {
  const moderate = field('moderateIntensityMinutes')(day);
  const vigorous = field('vigorousIntensityMinutes')(day);

  return moderate === null && vigorous === null ? null : (moderate ?? 0) + 2 * (vigorous ?? 0);
};

/** Every card a dashboard can have. The days are needed to find the main sports. */
export const cardDefinitions = (days: DaysByDate, units: Units): CardDefinition[] => {
  const { distance, weight, volume } = UNITS[units];

  return [
    {
      id: 'sleep',
      metric: 'sleep',
      title: 'Sleep',
      unit: 'Hours',
      form: 'bars',
      valueOf: hours('sleepMinutes'),
      parts: [
        { name: 'Deep', color: 'blue', valueOf: hours('deepSleepMinutes') },
        { name: 'Light', color: 'aqua', valueOf: hours('lightSleepMinutes') },
        { name: 'REM', color: 'violet', valueOf: hours('remSleepMinutes') },
      ],
      second: { label: 'Score', valueOf: field('sleepScore') },
      goal: { name: 'sleep need', metric: 'sleepNeed', valueOf: hours('sleepNeedMinutes') },
      watchFor: 'low',
      format: formatHours,
      suffix: '',
    },
    {
      id: 'hrv',
      metric: 'hrv',
      title: 'Heart rate variability',
      unit: 'Milliseconds, overnight',
      form: 'line',
      valueOf: field('overnightHrv'),
      range: { lowOf: field('lowestBalancedHrv'), highOf: field('highestBalancedHrv') },
      watchFor: 'low',
      format: formatWhole,
      suffix: ' ms',
    },
    {
      id: 'restingHeartRate',
      metric: 'heartRate',
      title: 'Resting heart rate',
      unit: 'Beats per minute',
      form: 'line',
      valueOf: field('restingHeartRate'),
      range: 'last 60 days',
      watchFor: 'high',
      format: formatWhole,
      suffix: ' bpm',
    },
    {
      id: 'stress',
      metric: 'stress',
      title: 'Stress',
      unit: 'Average of the day, 0 to 100',
      form: 'line',
      valueOf: field('stress'),
      range: 'last 60 days',
      watchFor: 'high',
      changesDuringDay: true,
      format: formatWhole,
      suffix: '',
    },
    {
      id: 'bodyBattery',
      metric: 'bodyBattery',
      title: 'Body Battery, highest',
      unit: 'Lowest to highest, 0 to 100',
      form: 'ranges',
      valueOf: field('highestBodyBattery'),
      lowestOf: field('lowestBodyBattery'),
      range: 'last 60 days',
      watchFor: 'low',
      changesDuringDay: true,
      format: formatWhole,
      suffix: '',
    },
    {
      id: 'respiration',
      metric: 'respiration',
      title: 'Respiration',
      unit: 'Breaths per minute, during sleep',
      form: 'line',
      valueOf: field('overnightRespiration'),
      range: 'last 60 days',
      watchFor: 'high',
      format: formatDecimal,
      suffix: ' per min',
    },
    {
      id: 'bloodOxygen',
      metric: 'bloodOxygen',
      title: 'Blood oxygen',
      unit: 'Percent, during sleep',
      form: 'line',
      valueOf: field('bloodOxygen'),
      range: 'last 60 days',
      watchFor: 'low',
      format: formatWhole,
      suffix: '%',
    },
    {
      id: 'steps',
      metric: 'steps',
      title: 'Steps',
      unit: 'Per day',
      form: 'bars',
      valueOf: field('steps'),
      goal: { name: 'goal', metric: 'steps', valueOf: field('stepsGoal') },
      watchFor: 'low',
      changesDuringDay: true,
      format: formatWhole,
      suffix: '',
    },
    {
      id: 'trainingTime',
      metric: 'activities',
      title: 'Training time',
      unit: 'Hours',
      form: 'bars',
      ...bySport(days, ({ minutes = 0 }) => minutes / MINUTES_PER_HOUR),
      isWeekly: true,
      format: formatHours,
      suffix: '',
    },
    {
      id: 'distance',
      metric: 'activities',
      title: 'Distance',
      unit: distance.name,
      form: 'bars',
      ...bySport(days, ({ distanceKm = 0 }) => distanceKm * distance.perKilometer),
      isWeekly: true,
      format: formatDecimal,
      suffix: distance.suffix,
    },
    {
      id: 'intensityMinutes',
      metric: 'intensityMinutes',
      title: 'Intensity minutes',
      unit: 'Minutes, vigorous ones count twice',
      form: 'bars',
      valueOf: intensityMinutes,
      goal: {
        name: 'weekly goal',
        metric: 'intensityMinutes',
        valueOf: field('weeklyIntensityMinutesGoal'),
      },
      watchFor: 'low',
      isWeekly: true,
      format: formatWhole,
      suffix: ' min',
    },
    {
      id: 'floors',
      metric: 'floors',
      title: 'Floors climbed',
      unit: 'Per day',
      form: 'bars',
      valueOf: field('floorsClimbed'),
      goal: { name: 'goal', metric: 'floors', valueOf: field('floorsGoal') },
      watchFor: 'low',
      changesDuringDay: true,
      format: formatWhole,
      suffix: '',
    },
    {
      id: 'calories',
      metric: 'calories',
      title: 'Calories burned',
      unit: 'Kilocalories per day',
      form: 'bars',
      valueOf: field('totalCalories'),
      changesDuringDay: true,
      format: formatWhole,
      suffix: ' kcal',
    },
    {
      id: 'caloriesEaten',
      metric: 'foodLogs',
      title: 'Calories eaten',
      unit: 'Kilocalories per day',
      form: 'bars',
      valueOf: field('caloriesEaten'),
      changesDuringDay: true,
      format: formatWhole,
      suffix: ' kcal',
    },
    {
      id: 'hydration',
      metric: 'hydration',
      title: 'Hydration',
      unit: `${volume.name} per day`,
      form: 'bars',
      valueOf: field('hydrationMl', volume.perMilliliter),
      changesDuringDay: true,
      format: formatDecimal,
      suffix: volume.suffix,
    },
    {
      id: 'weight',
      metric: 'weight',
      title: 'Weight',
      unit: weight.name,
      form: 'line',
      valueOf: field('weightKg', weight.perKilogram),
      isOccasional: true,
      format: formatDecimal,
      suffix: weight.suffix,
    },
    {
      id: 'runningVo2Max',
      metric: 'vo2Max',
      title: 'VO2 max, running',
      unit: 'ml/kg/min',
      form: 'line',
      valueOf: field('runningVo2Max'),
      watchFor: 'low',
      isOccasional: true,
      format: formatDecimal,
      suffix: '',
    },
    {
      id: 'cyclingVo2Max',
      metric: 'vo2Max',
      title: 'VO2 max, cycling',
      unit: 'ml/kg/min',
      form: 'line',
      valueOf: field('cyclingVo2Max'),
      watchFor: 'low',
      isOccasional: true,
      format: formatDecimal,
      suffix: '',
    },
    {
      id: 'fitnessAge',
      metric: 'fitnessAge',
      title: 'Fitness age',
      unit: 'Years',
      form: 'line',
      valueOf: field('fitnessAge'),
      watchFor: 'high',
      isOccasional: true,
      format: formatDecimal,
      suffix: '',
    },
  ];
};
