import { addDays, type CalendarDay } from '#common';

import type { CardDefinition, Period } from '../types/card.types.ts';
import { cardDefinitions } from './card-definitions.service.ts';

export type CardBlock = {
  cardId: string;
  period: Period;
  /** Null follows today. */
  day: CalendarDay | null;
};

const PERIODS: Record<string, Period> = { today: 'today', 7: 7, 30: 30, 90: 90 };

export const CARDS: readonly Pick<CardDefinition, 'id' | 'title' | 'metric'>[] = cardDefinitions(
  {},
  'metric',
);

/** So that "Resting heart rate", "resting-heart-rate" and "restingHeartRate" are the same card. */
const simplify = (name: string): string => name.toLowerCase().replaceAll(/[^a-z0-9]/g, '');

const isRealDay = (text: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) &&
  !Number.isNaN(Date.parse(`${text}T00:00:00Z`)) &&
  addDays(text, 0) === text;

const readOptions = (text: string): Map<string, string> => {
  const options = new Map<string, string>();

  for (const line of text.split('\n').filter((other) => other.trim() !== '')) {
    const [name = '', ...value] = line.split(':');
    const option = name.trim().toLowerCase();

    if (!['card', 'period', 'date'].includes(option)) {
      throw new Error(`"${name.trim()}" is not an option. Use card, period and date.`);
    }

    options.set(option, value.join(':').trim());
  }

  return options;
};

/** Reads the text of a code block in a note. The error says how to correct it. */
export const parseCardBlock = (text: string): CardBlock => {
  const options = readOptions(text);
  const name = options.get('card') ?? '';
  const card = CARDS.find(({ id, title }) => [id, title].map(simplify).includes(simplify(name)));

  if (!card) {
    const problem = name ? `There is no card "${name}".` : 'Add a line such as "card: Sleep".';

    throw new Error(`${problem} Cards: ${CARDS.map(({ title }) => title).join(' · ')}.`);
  }

  const period = PERIODS[(options.get('period') ?? 'today').toLowerCase().replace(/ days?$/, '')];

  if (!period) {
    throw new Error('The period can be today, 7 days, 30 days or 90 days.');
  }

  const day = options.get('date') ?? null;

  if (day !== null && !isRealDay(day)) {
    throw new Error('Write the date as YYYY-MM-DD, such as 2026-12-31.');
  }

  return { cardId: card.id, period, day };
};
