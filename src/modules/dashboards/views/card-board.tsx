import type { JSX, TargetedPointerEvent } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';

import { moveCard } from '../services/card-order.service.ts';
import type { ChartTheme } from '../services/chart-config.service.ts';
import type { CardModel } from '../types/card.types.ts';
import { MetricCard } from './metric-card.tsx';

type Point = { x: number; y: number };
type Drag = {
  id: string;
  order: string[];
  pointer: Point;
  /** Where in the card it was picked up. */
  grip: Point;
  isOverGrid: boolean;
};

type CardBoardProps = {
  cards: CardModel[];
  /** Cards that are not on this dashboard. */
  otherCards: CardModel[];
  isEditing: boolean;
  theme: ChartTheme;
  onChange: (ids: string[]) => void;
};

/** A smaller movement is a click with an unsteady hand. */
const DRAG_STARTS_AT_PX = 5;
const NEW_CARD_GRIP: Point = { x: 40, y: 20 };
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };

/** The cards of a dashboard. While editing, they can be dragged, moved with the keys and hidden. */
export const CardBoard = ({
  cards,
  otherCards,
  isEditing,
  theme,
  onChange,
}: CardBoardProps): JSX.Element => {
  const [drag, setDrag] = useState<Drag | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const dragged = useRef<HTMLDivElement>(null);
  const movedByKey = useRef<string | null>(null);
  const ids = cards.map(({ id }) => id);
  const order = drag?.order ?? ids;
  const allCards = [...cards, ...otherCards];

  // The place of the card in the grid is known only after it is drawn there.
  useLayoutEffect(() => {
    const card = dragged.current;

    if (!drag || !card) {
      return undefined;
    }

    const { left, top } = card.getBoundingClientRect();
    const { pointer, grip } = drag;
    card.style.transform = `translate(${pointer.x - grip.x - left}px, ${pointer.y - grip.y - top}px)`;

    return () => {
      card.style.removeProperty('transform');
    };
  }, [drag]);

  // Moving a card in the page takes the focus away, so the next key would do nothing.
  useLayoutEffect(() => {
    if (movedByKey.current) {
      grid.current
        ?.querySelector<HTMLElement>(`[data-card="${movedByKey.current}"] .wristlog-grip`)
        ?.focus();
      movedByKey.current = null;
    }
  });

  const startDrag = (event: TargetedPointerEvent<HTMLElement>, id: string): void => {
    const isMainButton = event.button === 0;

    if (!isEditing || !isMainButton) {
      return;
    }

    const { ownerDocument } = event.currentTarget;
    const { left, top } = event.currentTarget.getBoundingClientRect();
    const start: Point = { x: event.clientX, y: event.clientY };
    const isNew = !ids.includes(id);
    const grip = isNew ? NEW_CARD_GRIP : { x: start.x - left, y: start.y - top };
    const listening = new AbortController();
    const { signal } = listening;
    let latest: Drag | null = null;

    const stop = (): void => {
      listening.abort();
      setDrag(null);
    };

    const move = ({ clientX: x, clientY: y }: PointerEvent): void => {
      const isStarted = Math.hypot(x - start.x, y - start.y) >= DRAG_STARTS_AT_PX;

      if (!latest && !isStarted) {
        return;
      }

      const below = ownerDocument.elementFromPoint(x, y);
      const over = below?.closest<HTMLElement>('[data-card]')?.dataset.card;
      const current = latest?.order ?? (isNew ? [...ids, id] : ids);
      latest = {
        id,
        grip,
        pointer: { x, y },
        isOverGrid: below?.closest('.wristlog-cards') != null,
        order: over && over !== id ? moveCard(current, id, current.indexOf(over)) : current,
      };
      setDrag(latest);
    };

    const drop = (): void => {
      stop();

      // A new card that is dropped somewhere else was not wanted after all.
      const isWanted = !isNew || latest?.isOverGrid;

      if (latest && isWanted) {
        onChange(latest.order);
      }
    };

    ownerDocument.addEventListener('pointermove', move, { signal });
    ownerDocument.addEventListener('pointerup', drop, { signal });
    ownerDocument.addEventListener('pointercancel', stop, { signal });
    ownerDocument.addEventListener(
      'keydown',
      ({ key }) => {
        if (key === 'Escape') {
          stop();
        }
      },
      { signal },
    );
  };

  const moveByKey = (event: KeyboardEvent, id: string): void => {
    const step = STEPS[event.key];

    if (step) {
      event.preventDefault();
      movedByKey.current = id;
      onChange(moveCard(ids, id, ids.indexOf(id) + step));
    }
  };

  const small = cards.some(({ chart }) => chart.isSmall) ? 'wristlog-small-cards' : '';
  const editing = isEditing ? 'wristlog-editing' : '';

  return (
    <div class={`${editing} ${drag ? 'wristlog-is-dragging' : ''}`}>
      <div ref={grid} class={`wristlog-cards ${small}`}>
        {order.map((id) => {
          const card = allCards.find((other) => other.id === id);

          return (
            card && (
              <div
                key={id}
                ref={drag?.id === id ? dragged : null}
                class={drag?.id === id ? 'wristlog-place wristlog-dragged' : 'wristlog-place'}
                data-card={id}
                onPointerDown={(event) => startDrag(event, id)}
              >
                <MetricCard card={card} theme={theme}>
                  {isEditing && (
                    <div class="wristlog-card-buttons">
                      <button
                        type="button"
                        class="wristlog-grip"
                        aria-label={`Move ${card.title}. Use the arrow keys.`}
                        onKeyDown={(event) => moveByKey(event, id)}
                      >
                        ⠿
                      </button>
                      <button
                        type="button"
                        aria-label={`Hide ${card.title}`}
                        // Pressing this button is never the start of a drag.
                        onPointerDown={(event) => event.stopPropagation()}
                        onClick={() => onChange(ids.filter((other) => other !== id))}
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </MetricCard>
              </div>
            )
          );
        })}
      </div>
      {isEditing && (
        <section class="wristlog-panel">
          <h3>More cards</h3>
          <p class="wristlog-muted">
            Drag a card up, or click it. Metrics that are off or have no data are not listed.
          </p>
          <div class="wristlog-buttons">
            {otherCards
              .filter(({ id, hasData }) => hasData && !order.includes(id))
              .map(({ id, title }) => (
                <button
                  key={id}
                  type="button"
                  class="wristlog-grip"
                  onPointerDown={(event) => startDrag(event, id)}
                  onClick={() => onChange([...ids, id])}
                >
                  + {title}
                </button>
              ))}
          </div>
        </section>
      )}
    </div>
  );
};
