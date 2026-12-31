import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

import { chartConfig, type ChartTheme } from '../services/chart-config.service.ts';
import type { ChartModel } from '../types/chart.types.ts';
import { formatDay } from '../utils/formats.utils.ts';

// Only the parts that are used, so the rest of Chart.js stays out of the plugin.
Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
);

type ChartCanvasProps = { model: ChartModel; theme: ChartTheme; description: string };

export const ChartCanvas = ({ model, theme, description }: ChartCanvasProps): JSX.Element => {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvas.current) {
      return;
    }

    const labels = model.dates.map(formatDay);
    const chart = new Chart(canvas.current, chartConfig({ model, theme, labels }));

    return () => chart.destroy();
  }, [model, theme]);

  return (
    <div class={model.isSmall ? 'wristlog-chart wristlog-small' : 'wristlog-chart'}>
      <canvas ref={canvas}>
        {/* For screen readers. Obsidian would show an aria-label as a tooltip over the chart. */}
        {description}
      </canvas>
    </div>
  );
};
