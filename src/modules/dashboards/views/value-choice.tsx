import type { JSX } from 'preact';
import { useState } from 'preact/hooks';

import type { ValueName } from '../services/value-definitions.service.ts';
import { Icon } from './icon.tsx';

type ValueChoiceProps = {
  /** Everything that can be picked. */
  known: readonly ValueName[];
  picked: readonly string[];
  onChange: (picked: string[]) => void;
};

/** The values on a person's own card, in the order they were picked. */
export const ValueChoice = ({ known, picked, onChange }: ValueChoiceProps): JSX.Element => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const found = known.filter(({ title, group }) =>
    `${title} ${group}`.toLowerCase().includes(search.toLowerCase()),
  );
  const toggle = (id: string): void =>
    onChange(picked.includes(id) ? picked.filter((other) => other !== id) : [...picked, id]);

  return (
    <>
      <div class="wristlog-chips">
        {picked.map((id) => {
          const title = known.find((other) => other.id === id)?.title ?? id;

          return (
            <button
              key={id}
              type="button"
              aria-label={`Remove ${title}`}
              onClick={() => toggle(id)}
            >
              {title}
              <Icon name="x" />
            </button>
          );
        })}
        <button
          type="button"
          class="wristlog-add"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? 'Done' : '+ Add value'}
        </button>
      </div>
      {isOpen && (
        <div class="wristlog-values">
          <input
            type="search"
            aria-label="Search values"
            placeholder={`Search ${known.length} values`}
            value={search}
            onInput={({ currentTarget }) => setSearch(currentTarget.value)}
          />
          <div>
            {[...new Set(found.map(({ group }) => group))].map((group) => (
              <section key={group}>
                <h4>{group}</h4>
                {found
                  .filter((value) => value.group === group)
                  .map(({ id, title }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={picked.includes(id)}
                      onClick={() => toggle(id)}
                    >
                      {title}
                    </button>
                  ))}
              </section>
            ))}
          </div>
        </div>
      )}
    </>
  );
};
