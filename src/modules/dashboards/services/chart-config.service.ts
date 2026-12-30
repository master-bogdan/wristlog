import type { ChartConfiguration, ChartDataset, Plugin, ScriptableContext } from 'chart.js';

import type { ChartModel, SeriesColor } from '../types/chart.types.ts';

/** The colors and the font of the person's Obsidian theme. */
export type ChartTheme = {
  series: Record<SeriesColor, string>;
  band: string;
  text: string;
  mutedText: string;
  grid: string;
  surface: string;
  font: string;
};

type Bar = [number, number];
type Dataset = ChartDataset<'bar' | 'line', (number | Bar | null)[]>;
type ConfigInput = { model: ChartModel; theme: ChartTheme; labels: string[] };

const NORMAL_RANGE = 'normal-range';

/** A value between two gaps has no line to be part of, so it is drawn as a dot. */
const dotSize = ({ dataset, dataIndex }: ScriptableContext<'line'>): number => {
  const isAlone = dataset.data[dataIndex - 1] == null && dataset.data[dataIndex + 1] == null;

  return isAlone || dataset.data.length <= 7 ? 4 : 0;
};

const crosshair = (color: string): Plugin<'bar' | 'line'> => ({
  id: 'crosshair',
  beforeDatasetsDraw: ({ ctx, chartArea, tooltip }) => {
    if (tooltip && tooltip.opacity > 0) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(tooltip.caretX, chartArea.top);
      ctx.lineTo(tooltip.caretX, chartArea.bottom);
      ctx.stroke();
      ctx.restore();
    }
  },
});

const datasetsOf = ({ series, form, band }: ChartModel, theme: ChartTheme): Dataset[] => {
  if (form === 'ranges') {
    const [lowest, highest] = series;
    const bars = (lowest?.values ?? []).map((low, index): Bar | null => {
      const high = highest?.values[index] ?? null;

      return low === null || high === null ? null : [low, high];
    });

    return [
      {
        type: 'bar',
        data: bars,
        backgroundColor: theme.series.blue,
        borderRadius: 4,
        borderSkipped: false,
        maxBarThickness: 16,
      },
    ];
  }

  if (form === 'bars') {
    const isStacked = series.length > 1;

    return series.map(({ name, color, values }) => ({
      type: 'bar',
      label: name,
      data: values,
      stack: 'all',
      backgroundColor: theme.series[color],
      maxBarThickness: 24,
      // A line in the background color separates the parts of a stack.
      ...(isStacked
        ? { borderColor: theme.surface, borderWidth: { top: 1.5 }, borderSkipped: false }
        : { borderRadius: { topLeft: 4, topRight: 4 } }),
    }));
  }

  const lines = series.map(({ name, color, values }): Dataset => ({
    type: 'line',
    label: name,
    data: values,
    borderColor: theme.series[color],
    backgroundColor: theme.series[color],
    borderWidth: 2,
    borderJoinStyle: 'round',
    pointRadius: dotSize,
    pointHoverRadius: 4,
    pointHoverBorderWidth: 2,
    pointHoverBorderColor: theme.surface,
  }));
  const limits = band ? [band.low, band.high] : [];

  return [
    ...lines,
    ...limits.map((values, index): Dataset => ({
      type: 'line',
      label: NORMAL_RANGE,
      data: values,
      borderWidth: 0,
      pointRadius: 0,
      pointHoverRadius: 0,
      backgroundColor: theme.band,
      fill: index === 1 ? '-1' : false,
    })),
  ];
};

export const chartConfig = ({
  model,
  theme,
  labels,
}: ConfigInput): ChartConfiguration<'bar' | 'line', (number | Bar | null)[]> => {
  const { form, format, series } = model;
  const isStacked = form === 'bars' && series.length > 1;

  return {
    type: form === 'line' ? 'line' : 'bar',
    data: { labels, datasets: datasetsOf(model, theme) },
    options: {
      animation: false,
      maintainAspectRatio: false,
      font: { family: theme.font },
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          stacked: isStacked,
          border: { color: theme.grid },
          grid: { display: false },
          ticks: { color: theme.mutedText, maxRotation: 0, autoSkipPadding: 16 },
        },
        y: {
          stacked: isStacked,
          beginAtZero: form !== 'line',
          // Space around a line, so that it doesn't touch the edges.
          grace: form === 'line' ? '10%' : 0,
          border: { display: false },
          grid: { color: theme.grid },
          ticks: {
            color: theme.mutedText,
            maxTicksLimit: 5,
            precision: 0,
            callback: (value) => Number(value).toLocaleString(),
          },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: theme.surface,
          borderColor: theme.grid,
          borderWidth: 1,
          titleColor: theme.mutedText,
          bodyColor: theme.text,
          boxHeight: 2,
          boxWidth: 12,
          padding: 10,
          filter: ({ dataset, raw }) => dataset.label !== NORMAL_RANGE && raw !== null,
          callbacks: {
            label: ({ dataset, raw }) => {
              if (Array.isArray(raw)) {
                return ` ${raw.map((value) => format(Number(value))).join(' – ')}`;
              }

              return ` ${format(Number(raw))}  ${dataset.label}`;
            },
          },
        },
      },
    },
    plugins: form === 'line' ? [crosshair(theme.mutedText)] : [],
  };
};
