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

export type FetchedDay = {
  responses: RawResponses;
  /** What could not be read for this day and why, such as "sleep (HTTP 500)". */
  failed: string[];
};
