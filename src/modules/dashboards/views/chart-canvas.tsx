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

type ChartCanvasProps = { model: ChartModel; theme: ChartTheme; labels: string[] };

export const ChartCanvas = ({ model, theme, labels }: ChartCanvasProps): JSX.Element => {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvas.current) {
      return;
    }

    const chart = new Chart(canvas.current, chartConfig({ model, theme, labels }));

    return () => chart.destroy();
  }, [model, theme, labels]);

  const summary = model.headlines.map(({ label, value }) => `${label}: ${value}`).join(', ');

  return (
    <div class="wristlog-chart">
      <canvas ref={canvas} role="img" aria-label={`${model.title}. ${summary}`} />
    </div>
  );
};
