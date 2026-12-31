import type { Activity } from '#modules/metrics';

import type { DaysByDate, Units } from '../types/card.types.ts';
import type { Workouts } from '../types/widget.types.ts';
import {
  formatDay,
  formatDecimal,
  formatHours,
  formatWhole,
  MINUTES_PER_HOUR,
} from '../utils/formats.utils.ts';
import { UNITS } from './card-definitions.service.ts';
import type { ResolvedPeriod } from './widget-period.service.ts';
import { activitiesOf, addUp, sportColors, sportOf } from './sports.service.ts';

type WorkoutsInput = {
  /** Also days outside the period, so that a sport keeps its color. */
  days: DaysByDate;
  period: Pick<ResolvedPeriod, 'first' | 'last'>;
  sport: string | null;
  units: Units;
};

/** The workouts of a period, newest first, and what they add up to in each sport. */
export const workoutsOf = ({ days, period, sport, units }: WorkoutsInput): Workouts => {
  const { distance } = UNITS[units];
  const colors = sportColors(days);
  const showTime = (minutes: number): string =>
    minutes > 0 ? formatHours(minutes / MINUTES_PER_HOUR) : '–';
  const showDistance = (kilometers: number): string =>
    kilometers > 0 ? `${formatDecimal(kilometers * distance.perKilometer)}${distance.suffix}` : '–';

  const workouts = Object.entries(days)
    .filter(([day]) => period.first <= day && day <= period.last)
    .sort(([one], [other]) => other.localeCompare(one))
    .flatMap(([day, values]) => activitiesOf(values).map((activity) => ({ day, activity })))
    .filter(({ activity }) => sport === null || sportOf(activity) === sport);
  const activities = workouts.map(({ activity }) => activity);
  const total = (some: Activity[], name: 'minutes' | 'distanceKm'): number =>
    addUp(some, (activity) => activity[name] ?? 0);

  return {
    sports: [...new Set(activities.map(sportOf))]
      .map((name) => {
        const same = activities.filter((activity) => sportOf(activity) === name);

        return {
          name,
          color: colors.get(name) ?? 'gray',
          count: same.length,
          time: showTime(total(same, 'minutes')),
          distance: showDistance(total(same, 'distanceKm')),
        };
      })
      .sort((one, other) => other.count - one.count),
    list: workouts.map(({ day, activity }, index) => ({
      key: `${day} ${index}`,
      day: formatDay(day),
      name: activity.name ?? sportOf(activity),
      color: colors.get(sportOf(activity)) ?? 'gray',
      time: showTime(activity.minutes ?? 0),
      distance: showDistance(activity.distanceKm ?? 0),
      heartRate:
        activity.averageHeartRate === undefined
          ? '–'
          : `${formatWhole(activity.averageHeartRate)} bpm`,
    })),
  };
};
