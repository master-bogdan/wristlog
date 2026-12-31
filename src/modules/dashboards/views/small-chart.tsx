import type { JSX } from 'preact';

import type { Values } from '../types/chart.types.ts';
import { knownOf } from '../utils/numbers.utils.ts';

type SmallChartProps = { values: Values; isBars?: boolean; width?: number; height?: number };

const EDGE = 5;
const DOT = 3.5;
const WIDEST_BAR = 10;

/** Shows only the direction. The numbers are beside it, so it has no axes. */
export const SmallChart = ({
  values,
  isBars = false,
  width = 120,
  height = 34,
}: SmallChartProps): JSX.Element => {
  const known = knownOf(values);
  const lowest = isBars ? 0 : Math.min(...known);
  const highest = Math.max(...known, lowest);
  const inner = { width: width - 2 * EDGE, height: height - 2 * EDGE };
  const isFlat = highest === lowest;
  const y = (value: number): number =>
    isFlat ? height / 2 : height - EDGE - ((value - lowest) / (highest - lowest)) * inner.height;

  if (isBars) {
    const slot = inner.width / values.length;
    const bar = Math.max(1, Math.min(WIDEST_BAR, slot - 2));

    return (
      <svg class="wristlog-small-chart" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        {values.map((value, index) => {
          const top = value ? y(value) : height - 2;

          return value === null ? null : (
            <rect
              key={index}
              x={EDGE + slot * (index + 0.5) - bar / 2}
              y={top}
              width={bar}
              height={height - top}
              rx={Math.min(2, bar / 2)}
              class={value === 0 ? 'wristlog-nothing' : ''}
            />
          );
        })}
      </svg>
    );
  }

  const step = values.length > 1 ? inner.width / (values.length - 1) : 0;
  const points = values.flatMap((value, index) =>
    value === null ? [] : [{ x: EDGE + index * step, y: y(value) }],
  );
  const [first] = points;
  const last = points.at(-1);
  const line = points.map((point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join('L');

  return (
    <svg class="wristlog-small-chart" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {first && last && (
        <>
          <path class="wristlog-area" d={`M${line}L${last.x} ${height}L${first.x} ${height}Z`} />
          <path class="wristlog-stroke" d={`M${line}`} />
          <circle cx={last.x} cy={last.y} r={DOT} />
        </>
      )}
    </svg>
  );
};
