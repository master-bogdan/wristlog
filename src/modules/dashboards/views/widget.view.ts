import { MarkdownRenderChild } from 'obsidian';
import { h, render } from 'preact';

import { currentDay, messageFor } from '#common';

import { buildWidget, daysOf } from '../services/widget.service.ts';
import { readWidget } from '../services/widget-text.service.ts';
import type { Widget } from '../types/widget.types.ts';
import { applyTheme } from './apply-theme.ts';
import type { DashboardSource } from './dashboards.view.ts';
import { WidgetContent } from './widget-content.tsx';

type WidgetViewInput = {
  /** What is written in the code block. */
  text: string;
  source: DashboardSource;
  onEdit: (widget: Widget) => void;
};

/** A widget in a note, in place of its code block. */
export class WidgetView extends MarkdownRenderChild {
  readonly #input: WidgetViewInput;
  #isClosed = false;

  constructor(element: HTMLElement, input: WidgetViewInput) {
    super(element);
    this.#input = input;
  }

  override onload(): void {
    this.containerEl.addClass('wristlog-view', 'wristlog-in-note');
    this.register(this.#input.source.onChange(() => void this.#show()));
    void this.#show();
  }

  override onunload(): void {
    this.#isClosed = true;
    render(null, this.containerEl);
  }

  async #show(): Promise<void> {
    const { text, source, onEdit } = this.#input;

    try {
      const widget = readWidget(text);
      const today = currentDay();
      const days = await source.readDays(daysOf(widget, today));
      const model = buildWidget({ widget, today, days, ...source.preferences() });

      if (!this.#isClosed) {
        render(
          h(WidgetContent, {
            model,
            hasCharts: widget.hasCharts,
            theme: applyTheme(this.containerEl),
            onEdit: () => onEdit(widget),
          }),
          this.containerEl,
        );
      }
    } catch (error) {
      render(
        h('p', { class: 'wristlog-muted' }, `Wristlog: ${messageFor(error)}`),
        this.containerEl,
      );
    }
  }
}
