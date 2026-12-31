import { expect, it } from 'vitest';

import { CARDS, parseCardBlock } from '../services/card-block.service.ts';

it('shows today when only the card is given', () => {
  expect(parseCardBlock('card: sleep')).toEqual({ cardId: 'sleep', period: 'today', day: null });
});

it('reads every option, in any order and with empty lines', () => {
  expect(parseCardBlock('date: 2026-12-20\n\n  Period:  30 days \ncard: steps\n')).toEqual({
    cardId: 'steps',
    period: 30,
    day: '2026-12-20',
  });
});

it.each(['restingHeartRate', 'Resting heart rate', 'resting-heart-rate'])(
  'finds a card as %s',
  (name) => {
    expect(parseCardBlock(`card: ${name}`).cardId).toBe('restingHeartRate');
  },
);

it('finds every card by its id and by its title', () => {
  for (const { id, title } of CARDS) {
    expect([id, title].map((name) => parseCardBlock(`card: ${name}`).cardId)).toEqual([id, id]);
  }
});

it.each([
  ['', 'Add a line such as "card: Sleep". Cards: Sleep · Heart rate variability'],
  ['card: mood', 'There is no card "mood". Cards: Sleep'],
  ['card: sleep\nperiod: 14 days', 'The period can be today, 7 days, 30 days or 90 days.'],
  ['card: sleep\ndate: yesterday', 'Write the date as YYYY-MM-DD'],
  ['card: sleep\ndate: 2026-02-31', 'Write the date as YYYY-MM-DD'],
  ['card: sleep\ndate: 9999-12-31', 'Write the date as YYYY-MM-DD'],
  ['card: sleep\ndate: 0000-01-01', 'Write the date as YYYY-MM-DD'],
  ['card: sleep\nperiod: constructor', 'The period can be today'],
  ['card: sleep\ncolor: red', '"color" is not an option. Use card, period and date.'],
])('says how to correct %j', (text, message) => {
  expect(() => parseCardBlock(text)).toThrow(message);
});
