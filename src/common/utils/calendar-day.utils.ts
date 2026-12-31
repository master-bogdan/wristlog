/** A date written as YYYY-MM-DD, without a time or a time zone. */
export type CalendarDay = string;
/** Both days are included. */
export type DayRange = { from: CalendarDay; to: CalendarDay };

/** Today where the person is now. "sv-SE" writes a date as YYYY-MM-DD. */
export const currentDay = (): CalendarDay => new Date().toLocaleDateString('sv-SE');

export const addDays = (day: CalendarDay, count: number): CalendarDay => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);

  return date.toISOString().slice(0, 10);
};

export const daysIn = ({ from, to }: DayRange): CalendarDay[] => {
  const days: CalendarDay[] = [];

  for (let day = from; day <= to; day = addDays(day, 1)) {
    days.push(day);
  }

  return days;
};
