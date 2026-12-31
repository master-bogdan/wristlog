import type { JSX } from 'preact';

import type { CardModel } from '../types/card.types.ts';

type HighlightsProps = { title: string; cards: CardModel[]; hint: string };

/** The few things to read first. Nothing is shown when there are none. */
export const Highlights = ({ title, cards, hint }: HighlightsProps): JSX.Element | null => {
  const entries = cards.flatMap((card) =>
    card.highlight ? [{ ...card.highlight, name: card.title }] : [],
  );

  if (entries.length === 0) {
    return null;
  }

  const isAnyUnwanted = entries.some(({ isUnwanted }) => isUnwanted);

  return (
    <section class={`wristlog-highlights ${isAnyUnwanted ? 'wristlog-unwanted' : ''}`}>
      <h3>{title}</h3>
      <ul>
        {entries.map(({ name, text, direction, isUnwanted }) => (
          <li key={name}>
            <span class={isUnwanted ? 'wristlog-warning' : ''}>
              {direction === 'up' ? '▲' : '▼'}
            </span>{' '}
            <strong>{name}</strong> {text}
          </li>
        ))}
      </ul>
      <p class="wristlog-muted">{hint}</p>
    </section>
  );
};
