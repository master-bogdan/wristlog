import type { CardDefinition, CardModel, Highlight } from '../types/card.types.ts';
import type { HighlightEntry } from '../types/widget.types.ts';
import { showRange, showValue } from '../utils/card-texts.utils.ts';
import { knownOf } from '../utils/numbers.utils.ts';
import { type CardHistory, type CardsInput, readHistory } from './card-history.service.ts';
import { DAYS_BEFORE, FEWEST_DAYS, sideOf } from './usual-range.service.ts';
import { valueDefinitions } from './value-definitions.service.ts';

/** One odd day happens to everyone, so it takes two in a row, unless it is a record. */
const FEWEST_UNUSUAL_DAYS = 2;

/** The values that are checked, by the card that shows them. */
const WATCHED: Record<string, readonly string[]> = {
  sleep: ['sleepMinutes', 'sleepScore'],
  hrv: ['hrv'],
  restingHeartRate: ['restingHeartRate'],
  stress: ['stress'],
  bodyBattery: ['bodyBattery'],
  respiration: ['overnightRespiration'],
  bloodOxygen: ['bloodOxygen'],
};

type Side = 'high' | 'low';

/** True for the highest or lowest value of the 60 days before it. */
const isRecord = (history: CardHistory, index: number, side: Side): boolean => {
  const value = history.finalValues[index] ?? null;
  const before = knownOf(history.values.slice(Math.max(0, index - DAYS_BEFORE), index));

  if (value === null || before.length < FEWEST_DAYS) {
    return false;
  }

  return side === 'high' ? value > Math.max(...before) : value < Math.min(...before);
};

/** What is unusual on the last day, or the day before when the last one has no final value. */
const unusualOf = (definition: CardDefinition, history: CardHistory): Highlight | null => {
  const { finalValues, ranges, isLastDayOver } = history;
  const isLastFinal = finalValues.at(-1) !== null;
  const last = finalValues.length - (isLastFinal ? 1 : 2);
  const sides = finalValues.map((value, index) => sideOf(value, ranges[index] ?? null));
  const side = sides[last] ?? null;
  const range = ranges[last] ?? null;

  if (side === null || range === null) {
    return null;
  }

  const daysInARow = last - sides.slice(0, last + 1).findLastIndex((other) => other !== side);
  const isStreak = daysInARow >= FEWEST_UNUSUAL_DAYS;

  if (!isStreak && !isRecord(history, last, side)) {
    return null;
  }

  const isHigh = side === 'high';
  const dayBefore = isLastDayOver ? ' the day before' : ' yesterday';
  const value = `${showValue(definition, finalValues[last] ?? null)}${isLastFinal ? '' : dayBefore}`;
  const usual = `${isHigh ? 'above' : 'below'} your usual ${showRange(definition, range)}`;

  return {
    text: isStreak
      ? `${value}, ${usual}, ${daysInARow} days in a row`
      : `${value}, ${isHigh ? 'highest' : 'lowest'} in ${DAYS_BEFORE} days`,
    direction: isHigh ? 'up' : 'down',
    isUnwanted: side === definition.watchFor,
  };
};

/** What asks for attention comes first. */
const byImportance = (entries: HighlightEntry[]): HighlightEntry[] =>
  [...entries].sort((one, other) => Number(other.isUnwanted) - Number(one.isUnwanted));

/** Everything unusual right now, for all metrics that are on or only for the given cards. */
export const worthALook = (
  input: CardsInput,
  cardIds: readonly string[] = Object.keys(WATCHED),
): HighlightEntry[] => {
  const watched = cardIds.flatMap((id) => WATCHED[id] ?? []);
  const definitions = valueDefinitions(input.days, input.units).filter(
    ({ id, metric }) => watched.includes(id) && input.metrics.includes(metric),
  );

  return byImportance(
    definitions.flatMap((definition) => {
      const highlight = unusualOf(definition, readHistory(definition, input));

      return highlight ? [{ ...highlight, id: definition.id, name: definition.title }] : [];
    }),
  );
};

/** Every average that moved, for better or worse. */
export const whatChanged = (cards: readonly CardModel[]): HighlightEntry[] =>
  byImportance(
    cards.flatMap(({ id, title, change }) => (change ? [{ ...change, id, name: title }] : [])),
  );
