import { type Plugin, PluginSettingTab, type SettingDefinitionItem } from 'obsidian';

import {
  isVaultFolder,
  type Settings,
  SYNC_INTERVAL_HOURS,
} from '../services/settings-schema.service.ts';
import type { SettingsStore } from '../services/settings-store.service.ts';

const UNIT_LABELS = {
  metric: 'Metric (km, kg)',
  imperial: 'Imperial (mi, lb)',
} satisfies Record<Settings['units'], string>;

const intervalLabel = (hours: number): string => {
  if (hours === 0) {
    return 'Off';
  }

  return hours === 1 ? 'Every hour' : `Every ${hours} hours`;
};

export class WristlogSettingTab extends PluginSettingTab {
  readonly #store: SettingsStore;

  constructor(plugin: Plugin, store: SettingsStore) {
    super(plugin.app, plugin);
    this.#store = store;
  }

  override getSettingDefinitions(): SettingDefinitionItem<keyof Settings>[] {
    return [
      {
        name: 'Data folder',
        desc: 'The folder in your vault where imported data is saved.',
        control: {
          type: 'folder',
          key: 'dataFolder',
          validate: (folder) =>
            isVaultFolder(folder) ? undefined : 'Choose a folder inside your vault.',
        },
      },
      {
        name: 'Units',
        desc: 'Used in dashboards. Saved files always use metric units.',
        control: { type: 'dropdown', key: 'units', options: UNIT_LABELS },
      },
      {
        name: 'Automatic sync',
        desc: 'How often to look for new data while the app is open.',
        control: {
          type: 'dropdown',
          key: 'syncIntervalHours',
          options: Object.fromEntries(
            SYNC_INTERVAL_HOURS.map((hours) => [String(hours), intervalLabel(hours)]),
          ),
        },
      },
    ];
  }

  // Obsidian's controls work with text, so the interval is converted in both directions.
  override getControlValue(key: keyof Settings): string {
    return String(this.#store.current()[key]);
  }

  override async setControlValue(key: keyof Settings, value: unknown): Promise<void> {
    await this.#store.update({ [key]: key === 'syncIntervalHours' ? Number(value) : value });
  }
}
