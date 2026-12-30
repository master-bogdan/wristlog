const MS_PER_HOUR = 3_600_000;

type SyncTiming = { lastAttempt: number | null; intervalHours: number; now: number };

/** An interval of 0 turns automatic sync off. Before the first attempt, a sync is always due. */
export const isSyncDue = ({ lastAttempt, intervalHours, now }: SyncTiming): boolean => {
  if (intervalHours === 0) {
    return false;
  }

  return lastAttempt === null || now - lastAttempt >= intervalHours * MS_PER_HOUR;
};
