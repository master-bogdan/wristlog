export const METRICS = [
  { id: 'sleep', group: 'Recovery', name: 'Sleep', isOnByDefault: true },
  { id: 'sleepNeed', group: 'Recovery', name: 'Sleep need', isOnByDefault: true },
  { id: 'hrv', group: 'Recovery', name: 'Heart rate variability', isOnByDefault: true },
  { id: 'heartRate', group: 'Recovery', name: 'Heart rate', isOnByDefault: true },
  { id: 'stress', group: 'Recovery', name: 'Stress', isOnByDefault: true },
  { id: 'bodyBattery', group: 'Recovery', name: 'Body Battery', isOnByDefault: true },
  { id: 'bloodOxygen', group: 'Recovery', name: 'Blood oxygen', isOnByDefault: true },
  { id: 'respiration', group: 'Recovery', name: 'Respiration', isOnByDefault: true },
  { id: 'steps', group: 'Activity', name: 'Steps', isOnByDefault: true },
  { id: 'floors', group: 'Activity', name: 'Floors', isOnByDefault: true },
  { id: 'calories', group: 'Activity', name: 'Calories', isOnByDefault: true },
  { id: 'intensityMinutes', group: 'Activity', name: 'Intensity minutes', isOnByDefault: true },
  { id: 'activities', group: 'Activity', name: 'Activities', isOnByDefault: true },
  { id: 'vo2Max', group: 'Fitness and body', name: 'VO2 max', isOnByDefault: true },
  { id: 'weight', group: 'Fitness and body', name: 'Weight', isOnByDefault: true },
  { id: 'hydration', group: 'Fitness and body', name: 'Hydration', isOnByDefault: true },
  { id: 'activityLocation', group: 'Sensitive', name: 'Activity location', isOnByDefault: false },
] as const;

export type MetricId = (typeof METRICS)[number]['id'];
