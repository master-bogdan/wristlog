import type { JSX } from 'preact';
import { useState } from 'preact/hooks';

import type { ChartTheme } from '../services/chart-config.service.ts';
import type { ChartModel, Period } from '../types/chart.types.ts';
import { ChartCard } from './chart-card.tsx';

const PERIODS: readonly Period[] = [7, 30, 90];

type DashboardPageProps = {
  title: string;
  theme: ChartTheme;
  hasDays: boolean;
  chartsFor: (period: Period) => ChartModel[];
};

export const DashboardPage = ({
  title,
  theme,
  hasDays,
  chartsFor,
}: DashboardPageProps): JSX.Element => {
  const [period, setPeriod] = useState<Period>(30);
  const charts = chartsFor(period);

  if (!hasDays) {
    return (
      <p class="wristlog-empty">
        There is no data to show yet. Open Settings → Wristlog and press Start import.
      </p>
    );
  }

  return (
    <>
      <header class="wristlog-header">
        <h2>{title}</h2>
        <div role="group" aria-label="Period">
          {PERIODS.map((days) => (
            <button
              key={days}
              type="button"
              class={days === period ? 'mod-cta' : ''}
              aria-pressed={days === period}
              onClick={() => setPeriod(days)}
            >
              {days} days
            </button>
          ))}
        </div>
      </header>
      {charts.length === 0 && (
        <p class="wristlog-empty">The metrics of this dashboard are off in the settings.</p>
      )}
      <div class="wristlog-cards">
        {charts.map((model) => (
          <ChartCard key={model.title} model={model} theme={theme} />
        ))}
      </div>
      <footer class="wristlog-muted">Data source: Garmin</footer>
    </>
  );
};
