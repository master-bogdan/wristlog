export type DatasetId =
  'dailySummary' | 'sleep' | 'hrv' | 'hydration' | 'weight' | 'vo2Max' | 'activities';

/** What Garmin returned for one calendar day, by dataset. */
export type RawResponses = Partial<Record<DatasetId, unknown>>;
