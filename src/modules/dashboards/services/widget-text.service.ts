import { type CalendarDay, isCalendarDay, ReadableError } from '#common';

import type { Widget, WidgetKind, WidgetPeriod } from '../types/widget.types.ts';
import { cardDefinitions } from './card-definitions.service.ts';
import { sportName } from './sports.service.ts';
import { isSportValue, valueDefinitions, valuesOfSport } from './value-definitions.service.ts';

const PERIODS = new Map<string, WidgetPeriod>([
  ['today', 'today'],
  ['7', 7],
  ['30', 30],
  ['90', 90],
  ['week', 'week'],
  ['month', 'month'],
  ['year', 'year'],
]);
/** For a block without a period. A single day can't show a list or a change. */
const PERIOD_WITHOUT_ANY: Record<WidgetKind, WidgetPeriod> = {
  card: 'today',
  'own card': 'today',
  workouts: 7,
  'worth a look': 'today',
  'what changed': 30,
};
const KINDS = new Map<string, WidgetKind>([
  ['owncard', 'own card'],
  ['workouts', 'workouts'],
  ['worthalook', 'worth a look'],
  ['whatchanged', 'what changed'],
]);
const OPTIONS = ['card', 'widget', 'title', 'values', 'charts', 'sport', 'period', 'date'];

export const CARDS = cardDefinitions({}, 'metric');
const VALUES = valueDefinitions({}, 'metric');

/** What the window starts with. */
export const NEW_WIDGET: Widget = {
  kind: 'own card',
  cardId: 'sleep',
  title: 'My card',
  values: ['sleepScore', 'hrv', 'stress'],
  hasCharts: true,
  sport: null,
  period: 7,
  day: null,
};

/** So that "Resting heart rate", "resting-heart-rate" and "restingHeartRate" are the same. */
const simplify = (name: string): string => name.toLowerCase().replaceAll(/[^a-z0-9]/g, '');

const readOptions = (text: string): Map<string, string> => {
  const options = new Map<string, string>();

  for (const line of text.split('\n').filter((other) => other.trim() !== '')) {
    const [name = '', ...value] = line.split(':');
    const option = name.trim().toLowerCase();

    if (!OPTIONS.includes(option)) {
      const known = `${OPTIONS.slice(0, -1).join(', ')} and ${OPTIONS.at(-1) ?? ''}`;

      throw new ReadableError(`"${name.trim()}" is not an option. Use ${known}.`);
    }

    options.set(option, value.join(':').trim());
  }

  return options;
};

const readCard = (name: string): string => {
  const card = CARDS.find(({ id, title }) => [id, title].map(simplify).includes(simplify(name)));

  if (!card) {
    const problem = name ? `There is no card "${name}".` : 'Add a line such as "card: Sleep".';

    throw new ReadableError(`${problem} Cards: ${CARDS.map(({ title }) => title).join(' · ')}.`);
  }

  return card.id;
};

const readValue = (name: string): string => {
  const value =
    VALUES.find(({ id, title }) => [id, title].map(simplify).includes(simplify(name))) ??
    (isSportValue(name) ? valuesOfSport(name, 'metric') : []).find(
      ({ id }) => simplify(id) === simplify(name),
    );

  if (!value) {
    throw new ReadableError(
      `There is no value "${name}". Values: ${VALUES.map(({ title }) => title).join(' · ')}. For one sport, write for example "Running distance".`,
    );
  }

  return value.id;
};

const readKind = (options: Map<string, string>): WidgetKind => {
  const name = options.get('widget');

  if (name === undefined) {
    return 'card';
  }

  const kind = KINDS.get(simplify(name));

  if (!kind) {
    throw new ReadableError(
      `There is no widget "${name}". Widgets: ${[...KINDS.values()].join(' · ')}.`,
    );
  }

  return kind;
};

const readPeriod = (options: Map<string, string>, kind: WidgetKind): WidgetPeriod => {
  const name = options.get('period');

  if (name === undefined || kind === 'worth a look') {
    return PERIOD_WITHOUT_ANY[kind];
  }

  const period = PERIODS.get(name.toLowerCase().replace(/ days?$/, ''));

  if (!period) {
    throw new ReadableError(
      'The period can be today, 7 days, 30 days, 90 days, week, month or year.',
    );
  }

  if (kind === 'what changed' && period === 'today') {
    throw new ReadableError('What changed compares averages, so it needs more than one day.');
  }

  return period;
};

const readDay = (options: Map<string, string>): CalendarDay | null => {
  const day = options.get('date') ?? null;

  if (day !== null && !isCalendarDay(day)) {
    throw new ReadableError('Write the date as YYYY-MM-DD, such as 2026-12-31.');
  }

  return day;
};

/** Reads the text of a code block in a note. The error says how to correct it. */
export const readWidget = (text: string): Widget => {
  const options = readOptions(text);
  const kind = readKind(options);
  const sport = options.get('sport');
  const names = (options.get('values') ?? '').split(',').map((name) => name.trim());
  const values = names.filter(Boolean).map(readValue);

  if (kind === 'own card' && values.length === 0) {
    throw new ReadableError('Add a line such as "values: Sleep score, Stress".');
  }

  return {
    ...NEW_WIDGET,
    kind,
    cardId: kind === 'card' ? readCard(options.get('card') ?? '') : NEW_WIDGET.cardId,
    title: options.get('title') ?? NEW_WIDGET.title,
    values: values.length > 0 ? values : NEW_WIDGET.values,
    hasCharts: options.get('charts')?.toLowerCase() !== 'off',
    sport: sport ? sportName(sport) : null,
    period: readPeriod(options, kind),
    day: readDay(options),
  };
};

const nameOf = (id: string, definitions: readonly { id: string; title: string }[]): string =>
  definitions.find((other) => other.id === id)?.title ?? id;

/** The code block for a note. It holds only what the widget uses. */
export const writeWidget = (widget: Widget): string => {
  const { kind, cardId, title, values, hasCharts, sport, period, day } = widget;
  const isOwn = kind === 'own card';
  const lines = [
    kind === 'card' ? `card: ${nameOf(cardId, CARDS)}` : `widget: ${kind}`,
    // One value has the name of the value as its title.
    isOwn && values.length > 1 ? `title: ${title}` : null,
    isOwn ? `values: ${values.map((id) => nameOf(id, VALUES)).join(', ')}` : null,
    isOwn && !hasCharts ? 'charts: off' : null,
    kind === 'workouts' && sport !== null ? `sport: ${sport}` : null,
    kind === 'worth a look'
      ? null
      : `period: ${typeof period === 'number' ? `${period} days` : period}`,
    day === null ? null : `date: ${day}`,
  ];

  return ['```wristlog', ...lines.filter((line) => line !== null), '```'].join('\n');
};

/** Where a widget is in a note, and the text of the note at that time. */
type Place = { text: string; lineStart: number; lineEnd: number };

/** Obsidian doesn't say if it keeps the line endings of Windows. */
const withoutReturns = (lines: string[]): string => lines.join('\n').replaceAll('\r', '');

/** The code block of a widget, or null when these lines hold something else too. */
export const blockAt = ({ text, lineStart, lineEnd }: Place): string | null => {
  const lines = text.split('\n').slice(lineStart, lineEnd + 1);
  const isBlock = /^(`{3,}|~{3,}) *wristlog\s*$/.test(lines[0] ?? '');
  const isClosed = /^(`{3,}|~{3,})\s*$/.test(lines.at(-1) ?? '');

  return isBlock && isClosed ? withoutReturns(lines) : null;
};

/**
 * Puts a changed widget in the place of the old one. Null when anything up to the end of the block
 * has changed since then, because the same lines could now be another widget.
 */
export const replaceBlock = (note: string, place: Place, block: string): string | null => {
  const upToBlock = (text: string): string =>
    withoutReturns(text.split('\n').slice(0, place.lineEnd + 1));

  if (blockAt(place) === null || upToBlock(note) !== upToBlock(place.text)) {
    return null;
  }

  const lines = note.split('\n');
  const endOf = (index: number): string => (lines[index]?.endsWith('\r') ? '\r' : '');
  // The last line of a note has no line ending at all.
  const last = endOf(place.lineEnd);

  return [
    ...lines.slice(0, place.lineStart),
    `${block.replaceAll('\n', `${endOf(place.lineStart)}\n`)}${last}`,
    ...lines.slice(place.lineEnd + 1),
  ].join('\n');
};
