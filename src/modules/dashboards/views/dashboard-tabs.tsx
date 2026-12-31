import type { JSX } from 'preact';
import { useState } from 'preact/hooks';

import { PRESETS } from '../constants/presets.constants.ts';
import type { SavedDashboard } from '../types/card.types.ts';

type DashboardTabsProps = {
  dashboards: readonly SavedDashboard[];
  active: number;
  onOpen: (index: number) => void;
  onAdd: (dashboard: SavedDashboard) => void;
};

const EMPTY: SavedDashboard = { name: 'My dashboard', cards: [] };

export const DashboardTabs = ({
  dashboards,
  active,
  onOpen,
  onAdd,
}: DashboardTabsProps): JSX.Element => {
  const [isAdding, setIsAdding] = useState(false);
  const add = ({ name, cards }: SavedDashboard): void => {
    const sameName = dashboards.filter((other) => other.name.startsWith(name)).length;
    setIsAdding(false);
    onAdd({ name: sameName > 0 ? `${name} ${sameName + 1}` : name, cards: [...cards] });
  };

  return (
    <>
      <nav class="wristlog-tabs" aria-label="Dashboards">
        {dashboards.map(({ name }, index) => (
          <button
            // Two dashboards can have the same name, and they have no other identity.
            key={index}
            type="button"
            aria-pressed={index === active}
            onClick={() => onOpen(index)}
          >
            {name}
          </button>
        ))}
        <button type="button" aria-expanded={isAdding} onClick={() => setIsAdding(!isAdding)}>
          + New
        </button>
      </nav>
      {isAdding && (
        <section class="wristlog-panel">
          <h3>New dashboard from a preset</h3>
          <div class="wristlog-buttons">
            {PRESETS.map((preset) => (
              <button key={preset.name} type="button" onClick={() => add(preset)}>
                {preset.name}
              </button>
            ))}
            <button type="button" onClick={() => add(EMPTY)}>
              Empty
            </button>
          </div>
        </section>
      )}
    </>
  );
};
