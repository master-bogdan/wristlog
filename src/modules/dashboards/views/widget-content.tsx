import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';

import type { ChartTheme } from '../services/chart-config.service.ts';
import type { ValueTile, WidgetModel, Workouts } from '../types/widget.types.ts';
import { Highlights } from './highlights.tsx';
import { Icon } from './icon.tsx';
import { MetricCard } from './metric-card.tsx';
import { SmallChart } from './small-chart.tsx';

type WidgetContentProps = {
  model: WidgetModel;
  hasCharts: boolean;
  theme: ChartTheme;
  /** Without it, the widget has no pencil. */
  onEdit?: () => void;
};
type PartProps = { title: string; children: ComponentChildren };

const WORKOUTS_SHOWN = 5;

const Values = ({
  title,
  tiles,
  hasCharts,
  children,
}: PartProps & { tiles: ValueTile[]; hasCharts: boolean }): JSX.Element => (
  <section class="wristlog-card">
    <header class="wristlog-card-header">
      <h3>{title}</h3>
      {children}
    </header>
    <dl class="wristlog-tiles">
      {tiles.map(({ id, title: name, value, note, isUnwanted, isBars, history }) => (
        <div key={id}>
          <dt>{name}</dt>
          <dd>{value}</dd>
          <p class={isUnwanted ? 'wristlog-note wristlog-warning' : 'wristlog-note'}>{note}</p>
          {hasCharts && <SmallChart values={history} isBars={isBars} />}
        </div>
      ))}
    </dl>
  </section>
);

const WorkoutList = ({
  title,
  workouts: { sports, list },
  children,
}: PartProps & { workouts: Workouts }): JSX.Element => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section class="wristlog-card">
      <header class="wristlog-card-header">
        <h3>{title}</h3>
        {children}
      </header>
      {list.length === 0 && <p class="wristlog-muted">There are no workouts in these days.</p>}
      <ul class="wristlog-sports">
        {sports.map(({ name, color, count, time, distance }) => (
          <li key={name}>
            <strong>
              <span class={`wristlog-key wristlog-${color}`} />
              {count} × {name}
            </strong>
            <span>
              {time} · {distance}
            </span>
          </li>
        ))}
      </ul>
      <ul class="wristlog-workouts">
        {list
          .slice(0, isOpen ? undefined : WORKOUTS_SHOWN)
          .map(({ key, day, name, color, time, distance, heartRate }) => (
            <li key={key}>
              <span>{day}</span>
              <strong>
                <span class={`wristlog-key wristlog-${color}`} />
                {name}
              </strong>
              <span>{time}</span>
              <span>{distance}</span>
              <span>{heartRate}</span>
            </li>
          ))}
      </ul>
      {list.length > WORKOUTS_SHOWN && (
        <button type="button" class="wristlog-link" onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? 'Show fewer' : `Show all ${list.length}`}
        </button>
      )}
    </section>
  );
};

/** What a widget looks like, in a note and in the window. */
export const WidgetContent = ({
  model: { title, isStatic, when, dates, content },
  hasCharts,
  theme,
  onEdit,
}: WidgetContentProps): JSX.Element => {
  const beside = (
    <span class="wristlog-when">
      <span class={isStatic ? 'wristlog-static' : ''} title={dates}>
        {isStatic && <Icon name="pin" />}
        {when}
      </span>
      {onEdit && (
        <button
          type="button"
          class="wristlog-edit clickable-icon"
          aria-label="Edit widget"
          onClick={onEdit}
        >
          <Icon name="pencil" />
        </button>
      )}
    </span>
  );

  switch (content.kind) {
    case 'card':
      return (
        <MetricCard card={{ ...content.card, title }} theme={theme}>
          {beside}
        </MetricCard>
      );
    case 'values':
      return (
        <Values title={title} tiles={content.tiles} hasCharts={hasCharts}>
          {beside}
        </Values>
      );
    case 'workouts':
      return (
        <WorkoutList title={title} workouts={content.workouts}>
          {beside}
        </WorkoutList>
      );
    case 'highlights':
      return (
        <Highlights title={title} entries={content.entries} hint={content.hint}>
          {beside}
        </Highlights>
      );
  }
};
