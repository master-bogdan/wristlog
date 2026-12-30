export type DatasetId =
  | 'dailySummary'
  | 'sleep'
  | 'hrv'
  | 'hydration'
  | 'weight'
  | 'vo2Max'
  | 'activities'
  | 'workouts'
  | 'fitnessAge'
  | 'heartRateZones'
  | 'foodLogs'
  | 'menstrualCycle';

/** What Garmin returned for one calendar day, by dataset. */
export type RawResponses = Partial<Record<DatasetId, unknown>>;
