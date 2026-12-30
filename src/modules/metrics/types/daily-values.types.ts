export type Activity = {
  id: number | undefined;
  type: string | undefined;
  name: string | undefined;
  start: string | undefined;
  minutes: number | undefined;
  distanceKm: number | undefined;
  averageHeartRate: number | undefined;
  calories: number | undefined;
};

/** The clean values of one calendar day, by name. A missing value is left out, never zero. */
export type DailyValues = { [name: string]: number | string | Activity[] };
