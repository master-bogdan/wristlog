import { addDays, type CalendarDay, type DayRange, ReadableError } from '#common';
import type { MetricId } from '#modules/metrics';

import type { CardDefinition, DaysByDate, Units } from '../types/card.types.ts';
import type { ValueTile, Widget, WidgetContent, WidgetModel } from '../types/widget.types.ts';
import { showValue } from '../utils/card-texts.utils.ts';
import { averageOf, totalOf } from '../utils/numbers.utils.ts';
import { cardDefinitions } from './card-definitions.service.ts';
import { type CardsInput, daysToLoad, readHistory } from './card-history.service.ts';
import { buildCard, buildCards } from './cards.service.ts';
import { whatChanged, worthALook } from './highlights.service.ts';
import { todayCard } from './today-card.service.ts';
import { totalBefore, trendOf } from './trend.service.ts';
import { valueDefinitions, valuesOfSport } from './value-definitions.service.ts';
import { movingName, resolvePeriod } from './widget-period.service.ts';
import { workoutsOf } from './workouts.service.ts';

type WidgetInput = {
  widget: Widget;
  today: CalendarDay;
  days: DaysByDate;
  metrics: readonly MetricId[];
  units: Units;
};

const NO_ADVICE = 'This is unusual for you. It is not medical advice.';
/** As on the small charts of the dashboards. */
const DAYS_ON_CHART_OF_ONE_DAY = 14;

/** The days a widget needs, also the ones it compares with. */
export const daysOf = (widget: Widget, today: CalendarDay): DayRange => {
  const { last, length } = resolvePeriod(widget, today);

  return { from: addDays(last, 1 - daysToLoad(length)), to: last };
};

const periodTile = (definition: CardDefinition, input: CardsInput, period: number): ValueTile => {
  const { id, title, form, watchFor, isTotal = false } = definition;
  const { values, finalValues } = readHistory(definition, input);
  const tile = { id, title, isBars: form === 'bars', history: values.slice(-period) };

  if (isTotal) {
    const before = totalBefore(values, period);

    return {
      ...tile,
      value: showValue(definition, totalOf(values.slice(-period))),
      note: before === null ? 'total' : `total · ${showValue(definition, before)} before`,
      isUnwanted: false,
    };
  }

  const trend = trendOf(definition, finalValues, period);
  const isUp = trend !== null && trend.now > trend.before;
  const isMoved = trend?.isNotable ?? false;
  const difference = trend
    ? `${isUp ? '↗' : '↘'} ${showValue(definition, Math.abs(trend.now - trend.before))}`
    : '';
  const comparison = isMoved ? difference : '→ same as before';

  return {
    ...tile,
    // On the first day of a week, only a value that still changes may be known.
    value: showValue(
      definition,
      averageOf(finalValues.slice(-period)) ?? averageOf(values.slice(-period)),
    ),
    note: trend ? `average · ${comparison}` : 'average',
    isUnwanted: isMoved && watchFor === (isUp ? 'high' : 'low'),
  };
};

const tileOf = (definition: CardDefinition, input: CardsInput): ValueTile => {
  if (input.period !== 'today') {
    return periodTile(definition, input, input.period);
  }

  const { id, title, form } = definition;
  const history = readHistory(definition, input);
  const { figures, note } = todayCard(definition, history);

  return {
    id,
    title,
    value: figures[0]?.value ?? '–',
    note: note?.text ?? '',
    isUnwanted: note?.isUnwanted ?? false,
    isBars: form === 'bars',
    history: history.values.slice(-DAYS_ON_CHART_OF_ONE_DAY),
  };
};

const isOffError = (): ReadableError => new ReadableError('This metric is off in the settings.');

const ownCard = ({ values, title }: Widget, input: CardsInput): [string, WidgetContent] => {
  const known = valueDefinitions(input.days, input.units);
  const definitions = values.flatMap(
    (id) => [...known, ...valuesOfSport(id, input.units)].find((one) => one.id === id) ?? [],
  );
  const isOn = ({ metric }: CardDefinition): boolean => input.metrics.includes(metric);
  const [first] = definitions;

  if (!first) {
    throw new ReadableError('Pick at least one value.');
  }

  if (!definitions.some(isOn)) {
    throw isOffError();
  }

  // One value has room for a whole chart.
  if (definitions.length === 1) {
    return [first.title, { kind: 'card', card: buildCard(first, input) }];
  }

  const tiles = definitions.map((one) => {
    const tile = tileOf(one, input);

    if (!isOn(one)) {
      return { ...tile, value: '–', note: 'off in the settings', history: [] };
    }

    return tile.value === '–' ? { ...tile, note: 'no data' } : tile;
  });

  return [title, { kind: 'values', tiles }];
};

const readyCard = ({ cardId }: Widget, input: CardsInput): [string, WidgetContent] => {
  const card = cardDefinitions(input.days, input.units).find(({ id }) => id === cardId);

  if (!card || !input.metrics.includes(card.metric)) {
    throw isOffError();
  }

  return [card.title, { kind: 'card', card: buildCard(card, input) }];
};

/** Works out everything a widget shows. An error says why it can't. */
export const buildWidget = (request: WidgetInput): WidgetModel => {
  const { widget, today, days, metrics, units } = request;
  const period = resolvePeriod(widget, today);
  const { last, length, dates, part } = period;
  const input: CardsInput = {
    days,
    lastDay: last,
    // A day in the future has no value yet, but it isn't today either.
    isLastDayOver: last !== today,
    period: length,
    metrics,
    units,
  };

  const contentOf = (): [string, WidgetContent] => {
    switch (widget.kind) {
      case 'card':
        return readyCard(widget, input);
      case 'own card':
        return ownCard(widget, input);
      case 'workouts': {
        if (!metrics.includes('activities')) {
          throw isOffError();
        }

        const workouts = workoutsOf({ days, period, sport: widget.sport, units });

        return [widget.sport ?? 'Workouts', { kind: 'workouts', workouts }];
      }
      case 'worth a look':
        return [
          'Worth a look',
          { kind: 'highlights', entries: worthALook(input), hint: NO_ADVICE },
        ];
      case 'what changed':
        return [
          'What changed',
          {
            kind: 'highlights',
            entries: whatChanged(buildCards(input)),
            hint: `Averages, compared with the ${length} days before.`,
          },
        ];
    }
  };

  const [title, content] = contentOf();
  const isStatic = widget.day !== null;
  const name = isStatic ? dates : movingName(widget.period);

  return { title, isStatic, when: part ? `${name}, ${part}` : name, dates, content };
};
