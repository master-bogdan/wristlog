import type { JSX } from 'preact';

import type { ChartModel, Values } from '../types/chart.types.ts';
import { formatDay } from '../utils/formats.utils.ts';

type ChartNumbersProps = { model: ChartModel };

/** The numbers of a chart as a table, newest first. */
export const ChartNumbers = ({ model }: ChartNumbersProps): JSX.Element => {
  const { dates, isWeekly, series, goal, band, format } = model;
  const columns: { name: string; values: Values }[] = [
    ...series,
    ...(goal ? [{ name: `Your ${goal.name}`, values: goal.values }] : []),
    ...(band
      ? [
          { name: 'Usual from', values: band.low },
          { name: 'Usual to', values: band.high },
        ]
      : []),
  ];

  return (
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
                <td>{formatDay(date)}</td>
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
  );
};
