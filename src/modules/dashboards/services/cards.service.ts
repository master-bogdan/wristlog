import type { CardDefinition, CardModel } from '../types/card.types.ts';
import { chartOf } from './card-chart.service.ts';
import { cardDefinitions } from './card-definitions.service.ts';
import { type CardsInput, readHistory } from './card-history.service.ts';
import { periodCard } from './period-card.service.ts';
import { todayCard } from './today-card.service.ts';

export const buildCard = (definition: CardDefinition, input: CardsInput): CardModel => {
  const history = readHistory(definition, input);
  const { period } = input;

  return {
    id: definition.id,
    title: definition.title,
    ...(period === 'today'
      ? todayCard(definition, history)
      : periodCard(definition, history, period)),
    hasData: history.values.some((value) => value !== null),
    chart: chartOf(definition, history, input),
  };
};

/** Builds every card whose metric is on. The dashboards choose from them. */
export const buildCards = (input: CardsInput): CardModel[] =>
  cardDefinitions(input.days, input.units)
    .filter(({ metric }) => input.metrics.includes(metric))
    .map((definition) => buildCard(definition, input));
