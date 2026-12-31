import type { Activity, DailyValues } from '#modules/metrics';

import type { CardDefinition, DaysByDate } from '../types/card.types.ts';
import type { SeriesColor } from '../types/chart.types.ts';

/** More colors than this can't all be told apart, so the other sports share a gray. */
const SPORT_COLORS: readonly SeriesColor[] = ['blue', 'orange', 'aqua'];
const OTHER = 'Other';

/** Garmin has many kinds of each sport, such as "trail_running" and "treadmill_running". */
const FAMILIES: readonly [part: string, sport: string][] = [
  ['running', 'Running'],
  ['cycling', 'Cycling'],
  ['biking', 'Cycling'],
  ['swimming', 'Swimming'],
  ['walking', 'Walking'],
  ['hiking', 'Hiking'],
];

/** Writes the name of a sport like everywhere else, such as "Strength training". */
export const sportName = (words: string): string =>
  `${words.charAt(0).toUpperCase()}${words.slice(1).toLowerCase()}`;

export const isCommonSport = (name: string): boolean =>
  FAMILIES.some(([, sport]) => sport === name);

export const sportOf = ({ type = 'other' }: Activity): string => {
  const family = FAMILIES.find(([part]) => type.includes(part));

  return family?.[1] ?? sportName(type.replaceAll('_', ' '));
};

export const activitiesOf = ({ activities }: DailyValues): Activity[] =>
  Array.isArray(activities) ? activities : [];

/**
 * The sports with the most time in everything that was loaded, not only in the chosen period, so
 * a sport keeps its color when the period changes.
 */
const mainSports = (days: DaysByDate): string[] => {
  const minutes = new Map<string, number>();

  for (const activity of Object.values(days).flatMap(activitiesOf)) {
    const sport = sportOf(activity);
    minutes.set(sport, (minutes.get(sport) ?? 0) + (activity.minutes ?? 0));
  }

  return [...minutes]
    .sort(([, first], [, second]) => second - first)
    .slice(0, SPORT_COLORS.length)
    .map(([sport]) => sport);
};

/** Every sport in the given days, the ones with the most time first in their own color. */
export const sportColors = (days: DaysByDate): Map<string, SeriesColor> => {
  const main = mainSports(days);
  const sports = new Set([...main, ...Object.values(days).flatMap(activitiesOf).map(sportOf)]);

  return new Map([...sports].map((sport, index) => [sport, SPORT_COLORS[index] ?? 'gray']));
};

export type AmountOf = (activity: Activity) => number;

export const addUp = (activities: Activity[], amountOf: AmountOf): number =>
  activities.reduce((sum, activity) => sum + amountOf(activity), 0);

/** The total of a day and its parts by sport. A day without activities counts as zero. */
export const bySport = (
  days: DaysByDate,
  amountOf: AmountOf,
): Required<Pick<CardDefinition, 'valueOf' | 'parts'>> => {
  const main = mainSports(days);
  const isPartOf = (sport: string, activity: Activity): boolean =>
    sport === OTHER ? !main.includes(sportOf(activity)) : sportOf(activity) === sport;

  return {
    valueOf: (day) => (Array.isArray(day.activities) ? addUp(activitiesOf(day), amountOf) : null),
    parts: [...main, OTHER].map((sport, index) => ({
      name: sport,
      color: SPORT_COLORS[index] ?? 'gray',
      valueOf: (day) =>
        addUp(
          activitiesOf(day).filter((activity) => isPartOf(sport, activity)),
          amountOf,
        ),
    })),
  };
};
