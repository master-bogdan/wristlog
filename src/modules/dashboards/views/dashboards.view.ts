import { ItemView, type WorkspaceLeaf } from 'obsidian';
import { h, render } from 'preact';

import { addDays, type CalendarDay, currentDay, type DayRange, type HelpLinks } from '#common';
import type { MetricId } from '#modules/metrics';

import { FIRST_DASHBOARDS } from '../constants/presets.constants.ts';
import { DAYS_LOADED } from '../services/card-history.service.ts';
import { buildCards } from '../services/cards.service.ts';
import type { DaysByDate, SavedDashboard, Units } from '../types/card.types.ts';
import { applyTheme } from './apply-theme.ts';
import { DashboardPage } from './dashboard-page.tsx';

export const DASHBOARDS_VIEW = 'wristlog-dashboards';

type Preferences = {
  metrics: readonly MetricId[];
  units: Units;
  /** Null until the person changes a dashboard for the first time. */
  dashboards: SavedDashboard[] | null;
};

export type DashboardSource = {
  links: HelpLinks;
  readDays: (range: DayRange) => Promise<DaysByDate>;
  preferences: () => Preferences;
  /** The new dashboards must be part of the preferences as soon as this returns. */
  saveDashboards: (dashboards: SavedDashboard[]) => Promise<void>;
  /** Calls the listener after new data, a changed setting or theme, and at midnight. Returns how to stop that. */
  onChange: (listener: () => void) => () => void;
};

type Loaded = { today: CalendarDay; days: DaysByDate };

export class DashboardsView extends ItemView {
  override icon = 'watch';
  readonly #source: DashboardSource;

  constructor(leaf: WorkspaceLeaf, source: DashboardSource) {
    super(leaf);
    this.#source = source;
  }

  // Obsidian calls this before the fields above exist, so it can't use them.
  override getViewType(): string {
    return DASHBOARDS_VIEW;
  }

  override getDisplayText(): string {
    return 'Wristlog';
  }

  override async onOpen(): Promise<void> {
    this.contentEl.addClass('wristlog-view');
    this.register(this.#source.onChange(() => void this.#load()));
    await this.#load();
  }

  override onClose(): Promise<void> {
    render(null, this.contentEl);

    return Promise.resolve();
  }

  async #load(): Promise<void> {
    try {
      const today = currentDay();
      const from = addDays(today, 1 - DAYS_LOADED);
      this.#show({ today, days: await this.#source.readDays({ from, to: today }) });
    } catch (error) {
      const text = error instanceof Error ? error.message : 'The data could not be read.';
      render(h('p', { class: 'wristlog-empty' }, text), this.contentEl);
    }
  }

  #show(loaded: Loaded): void {
    const { metrics, units, dashboards } = this.#source.preferences();
    const hasOwn = dashboards !== null && dashboards.length > 0;

    render(
      h(DashboardPage, {
        dashboards: hasOwn ? dashboards : FIRST_DASHBOARDS,
        links: this.#source.links,
        today: loaded.today,
        theme: applyTheme(this.contentEl),
        hasDays: Object.keys(loaded.days).length > 0,
        cardsFor: (period) =>
          buildCards({
            days: loaded.days,
            lastDay: loaded.today,
            isLastDayOver: false,
            period,
            metrics,
            units,
          }),
        onSave: (changed) => {
          void this.#source.saveDashboards(changed);
          // Without waiting for the file, so that a dropped card stays where it is.
          this.#show(loaded);
        },
      }),
      this.contentEl,
    );
  }
}
