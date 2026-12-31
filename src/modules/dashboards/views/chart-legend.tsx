import type { JSX } from 'preact';

import type { ChartModel } from '../types/chart.types.ts';

type ChartLegendProps = { model: ChartModel };

export const ChartLegend = ({ model }: ChartLegendProps): JSX.Element | null => {
  const { series, form, average, band, goal, marks } = model;
  const [first] = series;
  // Both ends of a range bar have the same color.
  const values = form === 'ranges' && first ? [{ ...first, name: 'Lowest to highest' }] : series;
  const entries = [
    ...values.map(({ name, color }) => ({
      name,
      key: `wristlog-${color} ${form === 'line' ? 'wristlog-line' : ''}`,
    })),
    ...(average ? [{ name: '7-day average', key: 'wristlog-blue wristlog-line' }] : []),
    ...(goal ? [{ name: `Your ${goal.name}`, key: 'wristlog-goal' }] : []),
    ...(band ? [{ name: band.name, key: 'wristlog-band' }] : []),
    ...(marks ? [{ name: 'Out of range', key: 'wristlog-mark' }] : []),
  ];

  // The title already names a single series.
  if (entries.length < 2) {
    return null;
  }

  return (
    <ul class="wristlog-legend">
      {entries.map(({ name, key }) => (
        <li key={name}>
          <span class={`wristlog-key ${key}`} />
          {name}
        </li>
      ))}
    </ul>
  );
};
