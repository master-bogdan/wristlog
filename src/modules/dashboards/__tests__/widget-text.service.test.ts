import { describe, expect, it } from 'vitest';

import type { Widget } from '../types/widget.types.ts';
import {
  blockAt,
  CARDS,
  NEW_WIDGET,
  readWidget,
  replaceBlock,
  writeWidget,
} from '../services/widget-text.service.ts';

/** What stands between the fences. */
const textOf = (widget: Widget): string => writeWidget(widget).split('\n').slice(1, -1).join('\n');

describe('blocks from version 0.1', () => {
  it('shows today when only the card is given', () => {
    expect(readWidget('card: sleep')).toMatchObject({
      kind: 'card',
      cardId: 'sleep',
      period: 'today',
      day: null,
    });
  });

  it('reads every option, in any order and with empty lines', () => {
    expect(readWidget('date: 2026-12-20\n\n  Period:  30 days \ncard: steps\n')).toMatchObject({
      kind: 'card',
      cardId: 'steps',
      period: 30,
      day: '2026-12-20',
    });
  });

  it.each(['restingHeartRate', 'Resting heart rate', 'resting-heart-rate'])(
    'finds a card as %s',
    (name) => {
      expect(readWidget(`card: ${name}`).cardId).toBe('restingHeartRate');
    },
  );

  it('finds every card by its id and by its title', () => {
    for (const { id, title } of CARDS) {
      expect([id, title].map((name) => readWidget(`card: ${name}`).cardId)).toEqual([id, id]);
    }
  });
});

it.each([
  ['', 'Add a line such as "card: Sleep". Cards: Sleep · Heart rate variability'],
  ['card: mood', 'There is no card "mood". Cards: Sleep'],
  ['card: sleep\nperiod: 14 days', 'The period can be today, 7 days, 30 days, 90 days, week'],
  ['card: sleep\ndate: yesterday', 'Write the date as YYYY-MM-DD'],
  ['card: sleep\ndate: 2026-02-31', 'Write the date as YYYY-MM-DD'],
  ['card: sleep\ndate: 9999-12-31', 'Write the date as YYYY-MM-DD'],
  ['card: sleep\ndate: 0000-01-01', 'Write the date as YYYY-MM-DD'],
  ['card: sleep\nperiod: constructor', 'The period can be today'],
  ['card: sleep\ncolor: red', '"color" is not an option. Use card, widget, title'],
  ['widget: clock', 'There is no widget "clock". Widgets: own card · workouts'],
  ['widget: own card', 'Add a line such as "values: Sleep score, Stress".'],
  ['widget: own card\nvalues: mood', 'There is no value "mood". Values: Sleep score · Time asleep'],
  ['widget: what changed\nperiod: today', 'needs more than one day'],
])('says how to correct %j', (text, message) => {
  expect(() => readWidget(text)).toThrow(message);
});

describe('a widget in a note', () => {
  const widgets: [string, Partial<Widget>, string][] = [
    ['a card', { kind: 'card', cardId: 'bodyBattery' }, 'card: Body Battery, highest'],
    ['one value', { values: ['overnightHeartRate'] }, 'values: Overnight heart rate'],
    [
      'several values',
      { title: 'Am I ready?', values: ['runningVo2Max', 'Trail running distance'] },
      'values: Running VO2 max, Trail running distance',
    ],
    ['a card without charts', { hasCharts: false }, 'charts: off'],
    ['all workouts', { kind: 'workouts' }, 'widget: workouts'],
    ['one sport', { kind: 'workouts', sport: 'Muay thai' }, 'sport: Muay thai'],
    ['worth a look', { kind: 'worth a look', period: 'today' }, 'widget: worth a look'],
    ['what changed', { kind: 'what changed', period: 'month' }, 'period: month'],
    ['a static widget', { period: 'week', day: '2026-12-28' }, 'date: 2026-12-28'],
  ];

  it.each(widgets)('means the same after it is written and read: %s', (_, changes, line) => {
    const text = textOf({ ...NEW_WIDGET, ...changes });

    expect(text.split('\n')).toContain(line);
    expect(textOf(readWidget(text))).toBe(text);
    expect(readWidget(text)).toMatchObject({ ...changes });
  });

  it.each(['Sleep time', 'Awake time', 'Heart distance'])('knows that %s is no sport', (name) => {
    expect(() => readWidget(`widget: own card\nvalues: ${name}`)).toThrow('There is no value');
  });

  it('finds a sport however it is written', () => {
    expect(readWidget('widget: workouts\nsport: strength training').sport).toBe(
      'Strength training',
    );
    expect(readWidget('widget: own card\nvalues: RUNNING distance').values).toEqual([
      'Running distance',
    ]);
  });

  it('writes a date only for a static widget', () => {
    expect(textOf(NEW_WIDGET)).not.toContain('date');
  });
});

describe('changing a widget', () => {
  const NOTE = 'Before\n```wristlog\ncard: Sleep\n```\nAfter';
  const PLACE = { text: NOTE, lineStart: 1, lineEnd: 3 };
  const from = '```wristlog\ncard: Sleep\n```';

  it('replaces only its own block', () => {
    expect(blockAt(PLACE)).toBe(from);
    expect(replaceBlock(NOTE, PLACE, 'NEW')).toBe('Before\nNEW\nAfter');
    expect(replaceBlock(`${NOTE}\nWritten later`, PLACE, 'NEW')).toBe(
      'Before\nNEW\nAfter\nWritten later',
    );
  });

  it('leaves a note alone that has changed in the meantime', () => {
    expect(replaceBlock(`One more line\n${NOTE}`, PLACE, 'NEW')).toBeNull();
    expect(replaceBlock(NOTE.replace('Sleep', 'Steps'), PLACE, 'NEW')).toBeNull();
    expect(replaceBlock('', PLACE, 'NEW')).toBeNull();
  });

  it('never takes one of two equal widgets for the other', () => {
    const text = `${from}\n${from}`;
    const second = { text, lineStart: 3, lineEnd: 5 };

    expect(replaceBlock(text, second, 'NEW')).toBe(`${from}\nNEW`);
    // Three new lines above put the first one where the second one was.
    expect(replaceBlock(`1\n2\n3\n${text}`, second, 'NEW')).toBeNull();
  });

  it.each([
    ['Obsidian keeps them', (note: string) => note],
    ['Obsidian leaves them out', (note: string) => note.replaceAll('\r', '')],
  ])('keeps Windows line endings when %s', (_, asObsidian) => {
    const note = NOTE.replaceAll('\n', '\r\n');

    expect(replaceBlock(note, { ...PLACE, text: asObsidian(note) }, 'NEW\nBLOCK')).toBe(
      'Before\r\nNEW\r\nBLOCK\r\nAfter',
    );

    // The widget is the last thing in the note.
    const short = note.slice(0, note.indexOf('\r\nAfter'));

    expect(replaceBlock(short, { ...PLACE, text: asObsidian(short) }, 'NEW\nBLOCK')).toBe(
      'Before\r\nNEW\r\nBLOCK',
    );
  });

  it.each([
    ['a callout around it', '> [!note]\n> ```wristlog\n> card: Sleep\n> ```'],
    ['another language', '```js\ncard: Sleep\n```'],
    ['text after it', '```wristlog\ncard: Sleep\n```\nMy text'],
  ])('does not touch %s', (_, note) => {
    const lineEnd = note.split('\n').length - 1;

    expect(blockAt({ text: note, lineStart: 0, lineEnd })).toBeNull();
  });
});
