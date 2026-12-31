import { MarkdownRenderChild } from 'obsidian';
import { h, render } from 'preact';

import { addDays, currentDay } from '#common';

import { parseCardBlock } from '../services/card-block.service.ts';
import { DAYS_LOADED } from '../services/card-history.service.ts';
import { buildCards } from '../services/cards.service.ts';
import type { CardModel } from '../types/card.types.ts';
import type { DashboardSource } from './dashboards.view.ts';
import { applyTheme } from './apply-theme.ts';
import { MetricCard } from './metric-card.tsx';

type CardBlockInput = { text: string; source: DashboardSource };

/** One card in a note, in place of a code block. */
export class CardBlockView extends MarkdownRenderChild {
  readonly #text: string;
  readonly #source: DashboardSource;
  #isClosed = false;

  constructor(element: HTMLElement, { text, source }: CardBlockInput) {
    super(element);
    this.#text = text;
    this.#source = source;
  }

  override onload(): void {
    this.containerEl.addClass('wristlog-view', 'wristlog-in-note');
    this.register(this.#source.onChange(() => void this.#show()));
    void this.#show();
  }

  override onunload(): void {
    this.#isClosed = true;
    render(null, this.containerEl);
  }

  async #show(): Promise<void> {
    try {
      const card = await this.#readCard();

      if (!this.#isClosed) {
        render(h(MetricCard, { card, theme: applyTheme(this.containerEl) }), this.containerEl);
      }
    } catch (error) {
      const text = error instanceof Error ? error.message : 'The data could not be read.';
      render(h('p', { class: 'wristlog-muted' }, `Wristlog: ${text}`), this.containerEl);
    }
  }

  async #readCard(): Promise<CardModel> {
    const { cardId, period, day } = parseCardBlock(this.#text);
    const today = currentDay();
    const lastDay = day ?? today;
    const days = await this.#source.readDays({
      from: addDays(lastDay, 1 - DAYS_LOADED),
      to: lastDay,
    });
    const { metrics, units } = this.#source.preferences();
    const cards = buildCards({
      days,
      lastDay,
      isLastDayOver: lastDay < today,
      period,
      metrics,
      units,
    });
    const card = cards.find(({ id }) => id === cardId);

    if (!card) {
      throw new Error('This metric is off in the settings.');
    }

    return card;
  }
}
