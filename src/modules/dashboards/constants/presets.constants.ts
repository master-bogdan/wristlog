import type { SavedDashboard } from '../types/card.types.ts';

/** Starting points for a new dashboard. */
export const PRESETS: readonly SavedDashboard[] = [
  {
    name: 'Overview',
    cards: [
      'sleep',
      'hrv',
      'restingHeartRate',
      'stress',
      'bodyBattery',
      'steps',
      'intensityMinutes',
      'trainingTime',
    ],
  },
  {
    name: 'Recovery',
    cards: [
      'sleep',
      'hrv',
      'restingHeartRate',
      'stress',
      'bodyBattery',
      'respiration',
      'bloodOxygen',
    ],
  },
  {
    name: 'Activity',
    cards: ['steps', 'trainingTime', 'distance', 'intensityMinutes', 'floors', 'calories'],
  },
  { name: 'Body', cards: ['weight', 'runningVo2Max', 'fitnessAge', 'restingHeartRate'] },
];

/** What a person sees before they change anything. */
export const FIRST_DASHBOARDS = PRESETS.filter(({ name }) => name !== 'Body');
