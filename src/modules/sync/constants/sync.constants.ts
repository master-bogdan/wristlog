/** Garmin can still change a day after it ends, so each sync reads the last three days again. */
export const REFRESHED_DAYS = 3;

/** Older days are saved in parts of this size, so a pause or an error costs little. */
export const DAYS_PER_PART = 28;

/** Going back without an end stops after this many days in a row without data. */
export const EMPTY_DAYS_BEFORE_STOP = 365;

/** Going back without an end never passes this day, whatever Garmin answers. */
export const EARLIEST_DAY = '2000-01-01';
