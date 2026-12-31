import { type App, Modal } from 'obsidian';
import { h, render } from 'preact';

import { type CalendarDay, currentDay, messageFor } from '#common';

import { sportColors } from '../services/sports.service.ts';
import { valueDefinitions } from '../services/value-definitions.service.ts';
import { buildWidget, daysOf } from '../services/widget.service.ts';
import { cardRows } from '../services/widget-list.service.ts';
import { fitPeriod } from '../services/widget-period.service.ts';
import { NEW_WIDGET } from '../services/widget-text.service.ts';
import type { DaysByDate } from '../types/card.types.ts';
import type { Widget, WidgetModel } from '../types/widget.types.ts';
import { applyTheme } from './apply-theme.ts';
import type { DashboardSource } from './dashboards.view.ts';
import { WidgetPicker } from './widget-picker.tsx';

type WidgetWindowInput = {
  source: DashboardSource;
  /** The widget to change. Without one, a new one is made. */
  widget?: Widget;
  onDone: (widget: Widget) => void;
};

type Loaded = {
  from: CalendarDay;
  days: DaysByDate;
  /** What the window offers. It changes only with the days. */
  offer: Pick<Parameters<typeof WidgetPicker>[0], 'rows' | 'values' | 'sports'>;
};

/** Where a person chooses a widget and sets it up, before it goes into a note. */
export class WidgetWindow extends Modal {
  readonly #input: WidgetWindowInput;
  readonly #today = currentDay();
  #widget: Widget;
  #loaded: Loaded | null = null;

  constructor(app: App, input: WidgetWindowInput) {
    super(app);
    this.#input = input;
    this.#widget = input.widget ?? NEW_WIDGET;
  }

  override onOpen(): void {
    this.setTitle(this.#input.widget ? 'Edit widget' : 'Insert widget');
    this.modalEl.addClass('wristlog-window');
    this.contentEl.addClass('wristlog-view');
    void this.#change({});
  }

  override onClose(): void {
    render(null, this.contentEl);
    this.#loaded = null;
  }

  async #change(changes: Partial<Widget>): Promise<void> {
    const changed = { ...this.#widget, ...changes };
    this.#widget = changed;

    try {
      // The list on the left needs the newest days, whatever the widget shows.
      const ranges = [changed, NEW_WIDGET].map((widget) => daysOf(fitPeriod(widget), this.#today));
      const from = ranges.map((range) => range.from).sort()[0] ?? this.#today;
      const isLoaded = this.#loaded !== null && this.#loaded.from <= from;

      if (!isLoaded) {
        const days = await this.#input.source.readDays({ from, to: this.#today });
        this.#loaded = { from, days, offer: this.#offerOf(days) };
      }

      // The person may have clicked on while the files were read.
      if (this.#widget === changed && this.#loaded) {
        this.#show(this.#loaded);
      }
    } catch (error) {
      render(h('p', { class: 'wristlog-empty' }, messageFor(error)), this.contentEl);
    }
  }

  #offerOf(days: DaysByDate): Loaded['offer'] {
    const { metrics, units } = this.#input.source.preferences();

    return {
      rows: cardRows({
        days,
        lastDay: this.#today,
        isLastDayOver: false,
        period: 'today',
        metrics,
        units,
      }),
      values: valueDefinitions(days, units).filter(({ metric }) => metrics.includes(metric)),
      sports: [...sportColors(days).keys()],
    };
  }

  #show({ days, offer }: Loaded): void {
    const { metrics, units } = this.#input.source.preferences();
    const today = this.#today;
    const widget = fitPeriod(this.#widget);

    const modelOf = (): WidgetModel | string => {
      try {
        return buildWidget({ widget, today, days, metrics, units });
      } catch (error) {
        return messageFor(error);
      }
    };

    render(
      h(WidgetPicker, {
        widget,
        model: modelOf(),
        ...offer,
        today,
        theme: applyTheme(this.contentEl),
        isNew: !this.#input.widget,
        onChange: (changes) => void this.#change(changes),
        onCancel: () => this.close(),
        onDone: () => {
          this.close();
          this.#input.onDone(widget);
        },
      }),
      this.contentEl,
    );
  }
}
