import type { ComponentChildren, JSX } from 'preact';

import type { ChartTheme } from '../services/chart-config.service.ts';
import type { CardModel } from '../types/card.types.ts';
import { ChartCanvas } from './chart-canvas.tsx';
import { ChartLegend } from './chart-legend.tsx';
import { ChartNumbers } from './chart-numbers.tsx';

type MetricCardProps = { card: CardModel; theme: ChartTheme; children?: ComponentChildren };

/** One metric. The children are buttons beside the title. */
export const MetricCard = ({ card, theme, children }: MetricCardProps): JSX.Element => {
  const { title, figures, note, chart } = card;
  const { unit, isWeekly, isSmall, series } = chart;
  const hasValues = series.some(({ values }) => values.some((value) => value !== null));
  const description = `${title}. ${figures.map(({ label, value }) => `${label}: ${value}`).join(', ')}`;

  return (
    <section class="wristlog-card">
      <header class="wristlog-card-header">
        <h3>{title}</h3>
        {children}
      </header>
      {!isSmall && (
        <div class="wristlog-muted">{isWeekly ? `${unit}, per week from Monday` : unit}</div>
      )}
      <dl class="wristlog-figures">
        {figures.map(({ label, value, isUnwanted }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd class={isUnwanted ? 'wristlog-warning' : ''}>{value}</dd>
          </div>
        ))}
      </dl>
      {note && (
        <p class={note.isUnwanted ? 'wristlog-note wristlog-warning' : 'wristlog-note'}>
          {note.text}
        </p>
      )}
      {hasValues ? (
        <>
          {!isSmall && <ChartLegend model={chart} />}
          <ChartCanvas model={chart} theme={theme} description={description} />
          {!isSmall && <ChartNumbers model={chart} />}
        </>
      ) : (
        <p class="wristlog-muted">No data in this period.</p>
      )}
    </section>
  );
};
