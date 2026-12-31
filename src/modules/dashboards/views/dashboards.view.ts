import { ItemView, type WorkspaceLeaf } from 'obsidian';
import { h, render } from 'preact';

import { addDays, type CalendarDay, type DayRange, type HelpLinks } from '#common';
import type { MetricId } from '#modules/metrics';

import { FIRST_DASHBOARDS } from '../constants/presets.constants.ts';
import { DAYS_LOADED } from '../services/card-history.service.ts';
import { buildCards } from '../services/cards.service.ts';
import type { ChartTheme } from '../services/chart-config.service.ts';
import type { DaysByDate, SavedDashboard, Units } from '../types/card.types.ts';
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
  /** Calls the listener after a sync or a changed setting. Returns how to stop that. */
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
    this.contentEl.addClass('wristlog-dashboard');
    this.register(this.#source.onChange(() => void this.#load()));
    this.registerEvent(this.app.workspace.on('css-change', () => void this.#load()));
    await this.#load();
  }

  override onClose(): Promise<void> {
    render(null, this.contentEl);

    return Promise.resolve();
  }

  async #load(): Promise<void> {
    try {
      // "sv-SE" writes the day where the person is now as YYYY-MM-DD.
      const today: CalendarDay = new Date().toLocaleDateString('sv-SE');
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
        theme: this.#readTheme(),
        hasDays: Object.keys(loaded.days).length > 0,
        cardsFor: (period) => buildCards({ ...loaded, period, metrics, units }),
        onSave: (changed) => {
          void this.#source.saveDashboards(changed);
          // Without waiting for the file, so that a dropped card stays where it is.
          this.#show(loaded);
        },
      }),
      this.contentEl,
    );
  }

  /** A canvas can't use CSS variables, so their current values are read. */
  #readTheme(): ChartTheme {
    const style = getComputedStyle(this.contentEl);
    const read = (name: string): string => style.getPropertyValue(name).trim();

    return {
      series: {
        blue: read('--wristlog-blue'),
        orange: read('--wristlog-orange'),
        aqua: read('--wristlog-aqua'),
        violet: read('--wristlog-violet'),
        gray: read('--wristlog-gray'),
        pale: read('--wristlog-pale'),
      },
      band: read('--wristlog-band-color'),
      warning: read('--wristlog-warning-color'),
      text: read('--text-normal'),
      mutedText: read('--text-muted'),
      grid: read('--background-modifier-border'),
      surface: read('--background-primary'),
      font: style.fontFamily,
    };
  }
}
