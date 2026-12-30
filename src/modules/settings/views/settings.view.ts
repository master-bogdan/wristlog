import {
  type Plugin,
  PluginSettingTab,
  SecretComponent,
  type SettingDefinitionItem,
} from 'obsidian';

import { isMetricOn, METRICS } from '#modules/metrics';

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

const METRIC_GROUPS = [...new Set(METRICS.map(({ group }) => group))];

const METRIC_NOTES: Record<string, string> = {
  activityLocation: 'Saves where each activity starts and ends. This can show where you live.',
};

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

  override getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        name: 'Garmin key',
        desc: 'Create a personal API key in Garmin Connect, then add it here. It stays in secure storage on this device.',
        render: (setting) => {
          setting.addComponent((element) =>
            new SecretComponent(this.app, element)
              .setValue(this.#store.current().garminKeyName)
              .onChange((garminKeyName) => this.#store.update({ garminKeyName })),
          );
        },
      },
      {
        name: 'Data folder',
        desc: 'The folder in your vault where imported data is saved.',
        control: {
          // Not "folder": in testing it refused a wrong folder without showing why.
          type: 'text',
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
      ...METRIC_GROUPS.map((heading) => ({
        type: 'group' as const,
        heading,
        items: METRICS.filter(({ group }) => group === heading).map(({ id, name }) => ({
          name,
          desc: METRIC_NOTES[id] ?? '',
          control: { type: 'toggle' as const, key: id },
        })),
      })),
    ];
  }

  override getControlValue(key: string): unknown {
    const settings = this.#store.current();
    const metric = METRICS.find(({ id }) => id === key);

    if (metric) {
      return isMetricOn(settings.metrics, metric.id);
    }

    // The dropdown works with text, so the interval is converted in both directions.
    return key === 'syncIntervalHours' ? String(settings.syncIntervalHours) : { ...settings }[key];
  }

  override async setControlValue(key: string, value: unknown): Promise<void> {
    const isMetric = METRICS.some(({ id }) => id === key);

    if (isMetric) {
      const { metrics } = this.#store.current();
      await this.#store.update({ metrics: { ...metrics, [key]: value } });

      return;
    }

    await this.#store.update({ [key]: key === 'syncIntervalHours' ? Number(value) : value });
  }
}
