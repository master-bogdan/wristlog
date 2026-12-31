import { METRICS } from '#modules/metrics';

import type { CardModel } from '../types/card.types.ts';
import type { Values } from '../types/chart.types.ts';
import { totalOf } from '../utils/numbers.utils.ts';
import { cardDefinitions } from './card-definitions.service.ts';
import type { CardsInput } from './card-history.service.ts';
import { buildCard } from './cards.service.ts';

type CardRow = { id: string; title: string; value: string; history: Values };

/** One line for a chart: the total of a stacked bar, and the upper end of a range bar. */
const lineOf = ({ chart: { series, form, dates } }: CardModel): Values =>
  dates.map((_, index) => {
    const values = series.map((one) => one.values[index] ?? null);

    return form === 'ranges' ? (values.at(-1) ?? null) : totalOf(values);
  });

/** The ready-made cards whose metric is on, with their newest value, by group of metrics. */
export const cardRows = (input: CardsInput): { group: string; rows: CardRow[] }[] => {
  const cards = cardDefinitions(input.days, input.units).filter(({ metric }) =>
    input.metrics.includes(metric),
  );

  return [...new Set(METRICS.map(({ group }) => group))]
    .map((group) => ({
      group,
      rows: cards
        .filter((card) =>
          METRICS.some(({ id, group: other }) => id === card.metric && other === group),
        )
        .map((definition) => {
          const card = buildCard(definition, { ...input, period: 'today' });

          return {
            id: card.id,
            title: card.title,
            value: card.figures[0]?.value ?? '–',
            history: lineOf(card),
          };
        }),
    }))
    .filter(({ rows }) => rows.length > 0);
};
