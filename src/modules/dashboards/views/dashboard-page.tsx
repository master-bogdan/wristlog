import type { JSX } from 'preact';
import { useState } from 'preact/hooks';

import { addDays, type CalendarDay, type HelpLinks } from '#common';

import type { ChartTheme } from '../services/chart-config.service.ts';
import type { CardModel, Period, SavedDashboard } from '../types/card.types.ts';
import type { HighlightEntry } from '../types/widget.types.ts';
import { formatDay } from '../utils/formats.utils.ts';
import { CardBoard } from './card-board.tsx';
import { DashboardTabs } from './dashboard-tabs.tsx';
import { Highlights } from './highlights.tsx';

const PERIODS: readonly Period[] = ['today', 7, 30, 90];

type DashboardPageProps = {
  dashboards: readonly SavedDashboard[];
  links: HelpLinks;
  today: CalendarDay;
  theme: ChartTheme;
  hasDays: boolean;
  cardsFor: (period: Period) => CardModel[];
  /** What stands out on the given cards. */
  highlightsFor: (period: Period, cards: CardModel[]) => HighlightEntry[];
  onSave: (dashboards: SavedDashboard[]) => void;
};

export const DashboardPage = ({
  dashboards,
  links,
  today,
  theme,
  hasDays,
  cardsFor,
  highlightsFor,
  onSave,
}: DashboardPageProps): JSX.Element | null => {
  const [period, setPeriod] = useState<Period>('today');
  const [opened, setOpened] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  // Another tab may have deleted the dashboard that was open here.
  const active = Math.min(opened, dashboards.length - 1);
  const dashboard = dashboards[active];

  if (!hasDays) {
    return (
      <p class="wristlog-empty">
        There is no data to show yet. Open Settings → Wristlog and press Start import.
      </p>
    );
  }

  if (!dashboard) {
    return null;
  }

  const allCards = cardsFor(period);
  const cards = dashboard.cards.flatMap((id) => allCards.find((card) => card.id === id) ?? []);
  const cardIds = cards.map(({ id }) => id);
  // Not everyone has a watch that measures everything in a preset.
  const shownCards = isEditing ? cards : cards.filter(({ hasData }) => hasData);

  const change = (changes: Partial<SavedDashboard>): void =>
    onSave(dashboards.map((other, index) => (index === active ? { ...other, ...changes } : other)));

  const changeCards = (ids: string[]): void => {
    // Cards of a metric that is off now come back when it is turned on again.
    const unseen = dashboard.cards.filter((id) => !cardIds.includes(id) && !ids.includes(id));
    change({ cards: [...ids, ...unseen] });
  };

  const open = (index: number): void => {
    setOpened(index);
    setIsDeleting(false);
  };

  const remove = (): void => {
    onSave(dashboards.filter((_, index) => index !== active));
    open(0);
  };

  const isToday = period === 'today';
  const highlights = highlightsFor(period, cards);

  return (
    <>
      <DashboardTabs
        dashboards={dashboards}
        active={active}
        onOpen={open}
        onAdd={(added) => {
          onSave([...dashboards, added]);
          open(dashboards.length);
          setIsEditing(true);
        }}
      />
      <header class="wristlog-header">
        <div>
          {isEditing ? (
            <div class="wristlog-buttons">
              <input
                type="text"
                aria-label="Dashboard name"
                value={dashboard.name}
                onChange={({ currentTarget }) =>
                  change({ name: currentTarget.value.trim() || dashboard.name })
                }
              />
              {dashboards.length > 1 && (
                <button
                  type="button"
                  class={isDeleting ? 'mod-warning' : ''}
                  onClick={isDeleting ? remove : () => setIsDeleting(true)}
                >
                  {isDeleting ? 'Click again to delete' : 'Delete dashboard'}
                </button>
              )}
            </div>
          ) : (
            <h2>{dashboard.name}</h2>
          )}
          <div class="wristlog-muted">
            {isToday ? '' : `${formatDay(addDays(today, 1 - period))} – `}
            {formatDay(today)}
          </div>
        </div>
        <div class="wristlog-buttons">
          <div class="wristlog-buttons">
            {PERIODS.map((choice) => (
              <button
                key={choice}
                type="button"
                class={choice === period ? 'mod-cta' : ''}
                aria-pressed={choice === period}
                onClick={() => setPeriod(choice)}
              >
                {choice === 'today' ? 'Today' : `${choice} days`}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={isEditing}
            onClick={() => {
              setIsEditing(!isEditing);
              setIsDeleting(false);
            }}
          >
            {isEditing ? 'Done' : 'Customize'}
          </button>
        </div>
      </header>
      {highlights.length > 0 && (
        <Highlights
          title={isToday ? 'Worth a look' : `What changed in ${period} days`}
          entries={highlights}
          hint={
            isToday
              ? 'This is unusual for you. It is not medical advice.'
              : `Averages, compared with the ${period} days before.`
          }
        />
      )}
      {shownCards.length === 0 && (
        <p class="wristlog-empty">
          {isEditing
            ? 'This dashboard is empty. Add cards from the list below.'
            : 'There are no cards to show. Press Customize to add some, or turn on their metrics in the settings.'}
        </p>
      )}
      <CardBoard
        cards={shownCards}
        otherCards={allCards.filter(({ id }) => !cardIds.includes(id))}
        isEditing={isEditing}
        theme={theme}
        onChange={changeCards}
      />
      <footer class="wristlog-buttons wristlog-muted">
        Data source: Garmin
        <a href={links.reportBug}>Report a bug</a>
        <a href={links.contact}>Contact</a>
      </footer>
    </>
  );
};
