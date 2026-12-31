import type { ChartConfiguration, ChartDataset, Plugin, ScriptableContext } from 'chart.js';

import type { ChartModel, SeriesColor } from '../types/chart.types.ts';
import { totalOf } from '../utils/numbers.utils.ts';

/** The colors and the font of the person's Obsidian theme. */
export type ChartTheme = {
  series: Record<SeriesColor, string>;
  band: string;
  warning: string;
  text: string;
  mutedText: string;
  grid: string;
  surface: string;
  font: string;
};

type Bar = [number, number];
type Dataset = ChartDataset<'bar' | 'line', (number | Bar | null)[]>;
type ConfigInput = { model: ChartModel; theme: ChartTheme; labels: string[] };

/** Drawn, but left out of the tooltip. */
const RANGE = 'range';
const MARK = 'mark';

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

/** The values themselves, without anything they are compared with. */
const valuesOf = ({ series, form, isJoined }: ChartModel, theme: ChartTheme): Dataset[] => {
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
        backgroundColor: theme.series[lowest?.color ?? 'blue'],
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

  return series.map(({ name, color, values }) => ({
    type: 'line',
    label: name,
    data: values,
    borderColor: theme.series[color],
    backgroundColor: theme.series[color],
    borderWidth: 2,
    borderJoinStyle: 'round',
    spanGaps: isJoined,
    pointRadius: isJoined ? 3 : dotSize,
    pointHoverRadius: 4,
    pointHoverBorderWidth: 2,
    pointHoverBorderColor: theme.surface,
  }));
};

/** Chart.js draws the first dataset on top. */
const datasetsOf = (model: ChartModel, theme: ChartTheme): Dataset[] => {
  const { average, goal, marks, band, isSmall } = model;
  const markSize = isSmall ? 4 : 6;
  const line = { type: 'line', pointRadius: 0, pointHoverRadius: 0 } as const;

  return [
    ...(marks
      ? [
          {
            ...line,
            label: MARK,
            data: marks,
            showLine: false,
            pointStyle: 'rectRot',
            pointRadius: markSize,
            pointHoverRadius: markSize,
            pointBackgroundColor: theme.warning,
            pointBorderColor: theme.surface,
          } as const,
        ]
      : []),
    ...(average
      ? [
          {
            ...line,
            label: '7-day average',
            data: average,
            borderColor: theme.series.blue,
            backgroundColor: theme.series.blue,
            borderWidth: 2.5,
            borderJoinStyle: 'round',
          } as const,
        ]
      : []),
    ...(goal
      ? [
          {
            ...line,
            label: goal.name,
            data: goal.values,
            borderColor: theme.text,
            backgroundColor: theme.text,
            borderWidth: 1.25,
            borderDash: [4, 4],
          },
        ]
      : []),
    ...valuesOf(model, theme),
    ...(band ? [band.low, band.high] : []).map((values, index) => ({
      ...line,
      label: RANGE,
      data: values,
      borderWidth: 0,
      backgroundColor: theme.band,
      fill: index === 1 ? '-1' : false,
    })),
  ];
};

/** The numbers of one day in a single line, because a small chart has no room for more. */
export const summaryAt = ({ series, form, format }: ChartModel, index: number): string => {
  const values = series.flatMap(({ values: all }) => all[index] ?? []);

  return form === 'ranges' ? values.map(format).join(' – ') : format(totalOf(values) ?? 0);
};

export const chartConfig = ({
  model,
  theme,
  labels,
}: ConfigInput): ChartConfiguration<'bar' | 'line', (number | Bar | null)[]> => {
  const { form, format, series, isSmall } = model;
  const seriesNames = series.map(({ name }) => name);
  const isStacked = form === 'bars' && series.length > 1;

  return {
    type: form === 'line' ? 'line' : 'bar',
    data: { labels, datasets: datasetsOf(model, theme) },
    options: {
      animation: false,
      maintainAspectRatio: false,
      // Keeps marks at the edge from being cut off.
      layout: { padding: isSmall ? 6 : 0 },
      font: { family: theme.font },
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          display: !isSmall,
          stacked: isStacked,
          border: { color: theme.grid },
          grid: { display: false },
          ticks: { color: theme.mutedText, maxRotation: 0, autoSkipPadding: 16 },
        },
        y: {
          display: !isSmall,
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
          // A small chart shows only its values. A range bar has no name.
          filter: ({ dataset: { label = '' }, raw }) =>
            raw !== null &&
            (isSmall ? ['', ...seriesNames].includes(label) : ![RANGE, MARK].includes(label)),
          ...(isSmall ? { titleColor: theme.text, titleMarginBottom: 0, padding: 6 } : {}),
          callbacks: {
            title: ([item]) =>
              item && isSmall
                ? `${item.label}: ${summaryAt(model, item.dataIndex)}`
                : (item?.label ?? ''),
            label: ({ dataset, raw }) => {
              if (isSmall) {
                return [];
              }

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
