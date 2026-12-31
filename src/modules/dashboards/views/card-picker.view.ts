import { type App, FuzzySuggestModal } from 'obsidian';

import type { MetricId } from '#modules/metrics';

import { CARDS } from '../services/card-block.service.ts';

type Card = (typeof CARDS)[number];
type CardPickerInput = { metrics: readonly MetricId[]; onPick: (cardId: string) => void };

/** Lets a person choose a card by its name. */
export class CardPicker extends FuzzySuggestModal<Card> {
  readonly #metrics: readonly MetricId[];
  readonly #onPick: (cardId: string) => void;

  constructor(app: App, { metrics, onPick }: CardPickerInput) {
    super(app);
    this.#metrics = metrics;
    this.#onPick = onPick;
    this.setPlaceholder('Choose a card');
  }

  override getItems(): Card[] {
    return CARDS.filter(({ metric }) => this.#metrics.includes(metric));
  }

  override getItemText({ title }: Card): string {
    return title;
  }

  override onChooseItem({ id }: Card): void {
    this.#onPick(id);
  }
}
