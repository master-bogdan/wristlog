import type { ComponentChildren, JSX } from 'preact';

import type { HighlightEntry } from '../types/widget.types.ts';

type HighlightsProps = {
  title: string;
  entries: HighlightEntry[];
  hint: string;
  children?: ComponentChildren;
};

/** The few things to read first. The children are shown beside the title. */
export const Highlights = ({ title, entries, hint, children }: HighlightsProps): JSX.Element => {
  const isAnyUnwanted = entries.some(({ isUnwanted }) => isUnwanted);

  return (
    <section class={`wristlog-highlights ${isAnyUnwanted ? 'wristlog-unwanted' : ''}`}>
      <header class="wristlog-card-header">
        <h3>{title}</h3>
        {children}
      </header>
      {entries.length === 0 ? (
        <p class="wristlog-muted">Nothing stands out.</p>
      ) : (
        <>
          <ul>
            {entries.map(({ id, name, text, direction, isUnwanted }) => (
              <li key={id}>
                <span class={isUnwanted ? 'wristlog-warning' : ''}>
                  {direction === 'up' ? '▲' : '▼'}
                </span>{' '}
                <strong>{name}</strong> {text}
              </li>
            ))}
          </ul>
          <p class="wristlog-muted">{hint}</p>
        </>
      )}
    </section>
  );
};
