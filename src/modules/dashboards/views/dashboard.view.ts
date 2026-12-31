import { type IconName, ItemView, type WorkspaceLeaf } from 'obsidian';
import { h, render } from 'preact';

import { addDays, type CalendarDay, type DayRange } from '#common';
import type { MetricId } from '#modules/metrics';

import { activityCharts } from '../services/activity-charts.service.ts';
import type { ChartTheme } from '../services/chart-config.service.ts';
import { recoveryCharts } from '../services/recovery-charts.service.ts';
import type { ChartModel, ChartsInput, DaysByDate, Units } from '../types/chart.types.ts';
import { weekOf } from '../utils/chart-numbers.utils.ts';
import { DashboardPage } from './dashboard-page.tsx';

const LONGEST_PERIOD = 90;

type Dashboard = {
  type: string;
  title: string;
  icon: IconName;
  chartsFor: (input: ChartsInput) => ChartModel[];
};

export const DASHBOARDS: readonly Dashboard[] = [
  { type: 'wristlog-recovery', title: 'Recovery', icon: 'heart-pulse', chartsFor: recoveryCharts },
  { type: 'wristlog-activity', title: 'Activity', icon: 'activity', chartsFor: activityCharts },
];

export type DashboardSource = {
  readDays: (range: DayRange) => Promise<DaysByDate>;
  preferences: () => { metrics: readonly MetricId[]; units: Units };
  /** Calls the listener after a sync or a changed setting. Returns how to stop that. */
  onChange: (listener: () => void) => () => void;
};

/**
 * Obsidian asks for the type of a tab before the fields of its class exist, so the type comes from
 * this function and not from a field.
 */
export const dashboardView = (
  { type, title, icon, chartsFor }: Dashboard,
  source: DashboardSource,
): ((leaf: WorkspaceLeaf) => ItemView) => {
  class DashboardView extends ItemView {
    override icon = icon;

    override getViewType(): string {
      return type;
    }

    override getDisplayText(): string {
      return title;
    }

    override async onOpen(): Promise<void> {
      this.contentEl.addClass('wristlog-dashboard');
      this.register(source.onChange(() => void this.#show()));
      this.registerEvent(this.app.workspace.on('css-change', () => void this.#show()));
      await this.#show();
    }

    override onClose(): Promise<void> {
      render(null, this.contentEl);

      return Promise.resolve();
    }

    async #show(): Promise<void> {
      try {
        await this.#showDays();
      } catch (error) {
        const text = error instanceof Error ? error.message : 'The data could not be read.';
        render(h('p', { class: 'wristlog-empty' }, text), this.contentEl);
      }
    }

    async #showDays(): Promise<void> {
      // "sv-SE" writes the day where the person is now as YYYY-MM-DD.
      const today: CalendarDay = new Date().toLocaleDateString('sv-SE');
      const from = weekOf(addDays(today, 1 - LONGEST_PERIOD));
      const days = await source.readDays({ from, to: today });

      render(
        h(DashboardPage, {
          title,
          theme: this.#readTheme(),
          hasDays: Object.keys(days).length > 0,
          chartsFor: (period) => chartsFor({ days, today, period, ...source.preferences() }),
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
        },
        band: read('--wristlog-band'),
        text: read('--text-normal'),
        mutedText: read('--text-muted'),
        grid: read('--background-modifier-border'),
        surface: read('--background-primary'),
        font: style.fontFamily,
      };
    }
  }

  return (leaf) => new DashboardView(leaf);
};
