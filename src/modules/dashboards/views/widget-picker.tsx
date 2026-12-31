import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';

import type { CalendarDay } from '#common';

import type { ChartTheme } from '../services/chart-config.service.ts';
import type { ValueName } from '../services/value-definitions.service.ts';
import type { cardRows } from '../services/widget-list.service.ts';
import type { Widget, WidgetKind, WidgetModel, WidgetPeriod } from '../types/widget.types.ts';
import { Icon } from './icon.tsx';
import { SmallChart } from './small-chart.tsx';
import { TimeChoice } from './time-choice.tsx';
import { ValueChoice } from './value-choice.tsx';
import { WidgetContent } from './widget-content.tsx';

type WidgetPickerProps = {
  widget: Widget;
  /** The text says why the widget can't be shown. */
  model: WidgetModel | string;
  rows: ReturnType<typeof cardRows>;
  values: readonly ValueName[];
  sports: readonly string[];
  today: CalendarDay;
  theme: ChartTheme;
  isNew: boolean;
  onChange: (changes: Partial<Widget>) => void;
  onCancel: () => void;
  onDone: () => void;
};

const MADE_FOR_NOTES: readonly { kind: WidgetKind; name: string; hint: string; icon: string }[] = [
  { kind: 'own card', name: 'Your own card', hint: 'Any values you pick', icon: 'layout-grid' },
  { kind: 'workouts', name: 'Workouts', hint: 'What you did, per sport', icon: 'dumbbell' },
  { kind: 'worth a look', name: 'Worth a look', hint: 'Unusual for you', icon: 'triangle-alert' },
  { kind: 'what changed', name: 'What changed', hint: 'Averages that moved', icon: 'trending-up' },
];

const PERIODS: readonly { period: WidgetPeriod; name: string }[] = [
  { period: 'today', name: 'Day' },
  { period: 7, name: '7 days' },
  { period: 30, name: '30 days' },
  { period: 90, name: '90 days' },
  { period: 'week', name: 'Week' },
  { period: 'month', name: 'Month' },
  { period: 'year', name: 'Year' },
];

type PillsProps<Choice> = {
  choices: readonly { choice: Choice; name: string }[];
  chosen: Choice;
  onChoose: (choice: Choice) => void;
};

const Pills = <Choice extends string | number | null>({
  choices,
  chosen,
  onChoose,
}: PillsProps<Choice>): JSX.Element => (
  <div class="wristlog-pills">
    {choices.map(({ choice, name }) => (
      <button
        key={name}
        type="button"
        aria-pressed={choice === chosen}
        onClick={() => onChoose(choice)}
      >
        {name}
      </button>
    ))}
  </div>
);

const Field = ({ name, children }: { name: string; children: ComponentChildren }): JSX.Element => (
  <div class="wristlog-field">
    <div class="wristlog-muted">{name}</div>
    <div>{children}</div>
  </div>
);

/** All widgets on the left, the real widget with its options on the right. */
export const WidgetPicker = ({
  widget,
  model,
  rows,
  values,
  sports,
  today,
  theme,
  isNew,
  onChange,
  onCancel,
  onDone,
}: WidgetPickerProps): JSX.Element => {
  const [search, setSearch] = useState('');
  const isFound = (name: string): boolean => name.toLowerCase().includes(search.toLowerCase());
  const madeForNotes = MADE_FOR_NOTES.filter(({ name }) => isFound(name));
  const { kind, cardId, values: picked, hasCharts, sport, period } = widget;
  const isOwn = kind === 'own card';

  return (
    <>
      <div class="wristlog-panes">
        <aside>
          <input
            type="search"
            aria-label="Search widgets"
            placeholder="Search widgets"
            value={search}
            onInput={({ currentTarget }) => setSearch(currentTarget.value)}
          />
          <div class="wristlog-list">
            {madeForNotes.length > 0 && <h4>Made for notes</h4>}
            {madeForNotes.map(({ kind: other, name, hint, icon }) => (
              <button
                key={other}
                type="button"
                aria-pressed={kind === other}
                onClick={() => onChange({ kind: other })}
              >
                <Icon name={icon} />
                <span class="wristlog-name">
                  <strong>{name}</strong>
                  <small>{hint}</small>
                </span>
              </button>
            ))}
            {rows
              .map(({ group, rows: all }) => ({
                group,
                found: all.filter(({ title }) => isFound(title)),
              }))
              .filter(({ found }) => found.length > 0)
              .map(({ group, found }) => (
                <section key={group}>
                  <h4>{group}</h4>
                  {found.map(({ id, title, value, history }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={kind === 'card' && cardId === id}
                      onClick={() => onChange({ kind: 'card', cardId: id })}
                    >
                      <span class="wristlog-name">
                        <strong>{title}</strong>
                        <small>{value}</small>
                      </span>
                      <SmallChart values={history} width={70} height={24} />
                    </button>
                  ))}
                </section>
              ))}
          </div>
        </aside>
        <div class="wristlog-chosen-widget">
          <div class="wristlog-stage">
            {typeof model === 'string' ? (
              <p class="wristlog-empty">{model}</p>
            ) : (
              <WidgetContent model={model} hasCharts={hasCharts} theme={theme} />
            )}
          </div>
          {isOwn && (
            <Field name="Values">
              <ValueChoice
                known={values}
                picked={picked}
                onChange={(changed) => onChange({ values: changed })}
              />
            </Field>
          )}
          {isOwn && picked.length > 1 && (
            <Field name="Title">
              <div class="wristlog-buttons">
                <input
                  type="text"
                  aria-label="Title"
                  value={widget.title}
                  onInput={({ currentTarget }) => onChange({ title: currentTarget.value })}
                />
                <label>
                  <input
                    type="checkbox"
                    checked={hasCharts}
                    onChange={({ currentTarget }) => onChange({ hasCharts: currentTarget.checked })}
                  />
                  Small charts
                </label>
              </div>
            </Field>
          )}
          {kind === 'workouts' && (
            <Field name="Sport">
              <Pills
                choices={[
                  { choice: null, name: 'All sports' },
                  ...sports.map((name) => ({ choice: name, name })),
                ]}
                chosen={sport}
                onChoose={(choice) => onChange({ sport: choice })}
              />
            </Field>
          )}
          {kind !== 'worth a look' && (
            <Field name="Period">
              <Pills
                choices={PERIODS.filter(
                  (other) => kind !== 'what changed' || other.period !== 'today',
                ).map((other) => ({ choice: other.period, name: other.name }))}
                chosen={period}
                onChoose={(choice) => onChange({ period: choice })}
              />
            </Field>
          )}
          <Field name="Over time">
            <TimeChoice widget={widget} today={today} onChange={(day) => onChange({ day })} />
          </Field>
        </div>
      </div>
      <div class="modal-button-container">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" class="mod-cta" disabled={typeof model === 'string'} onClick={onDone}>
          {isNew ? 'Insert' : 'Save'}
        </button>
      </div>
    </>
  );
};
