import type { JSX } from 'preact';

import type { CalendarDay } from '#common';

import type { ChartTheme } from '../services/chart-config.service.ts';
import type { ChartModel, Values } from '../types/chart.types.ts';
import { ChartCanvas } from './chart-canvas.tsx';

type ChartCardProps = { model: ChartModel; theme: ChartTheme };

const dayLabel = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const labelOf = (date: CalendarDay): string => dayLabel.format(new Date(`${date}T00:00:00Z`));

export const ChartCard = ({ model, theme }: ChartCardProps): JSX.Element => {
  const { title, unit, form, dates, isWeekly, series, band, headlines, format } = model;
  const labels = dates.map(labelOf);
  const hasData = series.some(({ values }) => values.some((value) => value !== null));
  const hasLegend = (form === 'bars' && series.length > 1) || band !== undefined;
  const columns: { name: string; values: Values }[] = [
    ...series,
    ...(band
      ? [
          { name: 'Normal from', values: band.low },
          { name: 'Normal to', values: band.high },
        ]
      : []),
  ];

  return (
    <section class="wristlog-card">
      <header class="wristlog-card-header">
        <h3>{title}</h3>
        <span class="wristlog-muted">{isWeekly ? `${unit} per week, from Monday` : unit}</span>
      </header>
      {hasData ? (
        <>
          <dl class="wristlog-headlines">
            {headlines.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {hasLegend && (
            <ul class="wristlog-legend">
              {series.map(({ name, color }) => (
                <li key={name}>
                  <span
                    class={`wristlog-key wristlog-${color} ${form === 'line' ? 'wristlog-line' : ''}`}
                  />
                  {name}
                </li>
              ))}
              {band && (
                <li>
                  <span class="wristlog-key wristlog-band" />
                  {band.name}
                </li>
              )}
            </ul>
          )}
          <ChartCanvas model={model} theme={theme} labels={labels} />
          <details class="wristlog-numbers">
            <summary>Show numbers</summary>
            <table>
              <thead>
                <tr>
                  <th>{isWeekly ? 'Week from' : 'Day'}</th>
                  {columns.map(({ name }) => (
                    <th key={name}>{name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dates
                  .map((date, index) => (
                    <tr key={date}>
                      <td>{labels[index]}</td>
                      {columns.map(({ name, values }) => {
                        const value = values[index] ?? null;

                        return <td key={name}>{value === null ? '–' : format(value)}</td>;
                      })}
                    </tr>
                  ))
                  .reverse()}
              </tbody>
            </table>
          </details>
        </>
      ) : (
        <p class="wristlog-muted">No data in this period.</p>
      )}
    </section>
  );
};
