import type { JSX } from 'preact';

import { type CalendarDay } from '#common';

import { movePeriod, movingName, resolvePeriod } from '../services/widget-period.service.ts';
import type { Widget } from '../types/widget.types.ts';
import { Icon } from './icon.tsx';

type TimeChoiceProps = {
  widget: Widget;
  today: CalendarDay;
  /** Null makes the widget dynamic. */
  onChange: (day: CalendarDay | null) => void;
};

const DAYS_IN_PICTURE = 15;

/** Days on a line, and the part of them that the widget shows. */
const TimePicture = ({ isStatic }: { isStatic: boolean }): JSX.Element => (
  <svg class="wristlog-time" viewBox="0 0 150 30" aria-hidden="true">
    {Array.from({ length: DAYS_IN_PICTURE }, (_, index) => (
      <line key={index} x1={8 + index * 9} x2={8 + index * 9} y1="12" y2="20" />
    ))}
    <rect class={isStatic ? '' : 'wristlog-before'} x="39" y="6" width="50" height="20" rx="5" />
    {isStatic ? (
      <>
        <path d="M64 1v10" />
        <circle cx="64" cy="3.5" r="3" />
      </>
    ) : (
      <>
        <rect x="66" y="6" width="50" height="20" rx="5" />
        <path d="M120 16h22M136 10l6 6-6 6" />
      </>
    )}
  </svg>
);

/** Whether a widget moves with time or always shows the same days. */
export const TimeChoice = ({ widget, today, onChange }: TimeChoiceProps): JSX.Element => {
  const isStatic = widget.day !== null;
  const shown = { ...widget, day: widget.day ?? today };
  const { dates, last } = resolvePeriod(shown, today);
  const moving = movingName(widget.period).toLowerCase().replace(/^last/, 'the last');

  return (
    <div class="wristlog-choices">
      <div class={isStatic ? '' : 'wristlog-chosen'}>
        <button type="button" aria-pressed={!isStatic} onClick={() => onChange(null)}>
          <TimePicture isStatic={false} />
          <strong>Dynamic</strong>
          <span class="wristlog-muted">Moves with time. Always {moving}.</span>
        </button>
      </div>
      <div class={isStatic ? 'wristlog-chosen' : ''}>
        <button type="button" aria-pressed={isStatic} onClick={() => onChange(shown.day)}>
          <TimePicture isStatic />
          <strong>Static</strong>
          <span class="wristlog-muted">Stays as it is. Always {dates}.</span>
        </button>
        {isStatic && (
          <div class="wristlog-stepper">
            <button
              type="button"
              class="clickable-icon"
              aria-label="Earlier"
              onClick={() => onChange(movePeriod(shown, -1, today))}
            >
              <Icon name="chevron-left" />
            </button>
            <span>{dates}</span>
            <button
              type="button"
              class="clickable-icon"
              aria-label="Later"
              disabled={last >= today}
              onClick={() => onChange(movePeriod(shown, 1, today))}
            >
              <Icon name="chevron-right" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
