export type Activity = {
  id?: number | undefined;
  type?: string | undefined;
  name?: string | undefined;
  start?: string | undefined;
  minutes?: number | undefined;
  distanceKm?: number | undefined;
  averageHeartRate?: number | undefined;
  calories?: number | undefined;
  /** Minutes in heart rate zones 1 to 5. */
  minutesInZones?: number[] | undefined;
  /** Names of the planned workouts done in this activity. */
  workouts?: string[] | undefined;
};

/** The clean values of one calendar day, by name. A missing value is left out, never zero. */
export type DailyValues = { [name: string]: number | string | Activity[] };
