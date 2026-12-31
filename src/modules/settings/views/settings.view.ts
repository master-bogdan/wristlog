import {
  type Plugin,
  PluginSettingTab,
  SecretComponent,
  type SettingDefinitionItem,
} from 'obsidian';

import type { HelpLinks } from '#common';
import { isMetricOn, METRICS } from '#modules/metrics';

import {
  isVaultFolder,
  type Settings,
  SYNC_INTERVAL_HOURS,
} from '../services/settings-schema.service.ts';
import type { SettingsStore } from '../services/settings-store.service.ts';

const UNIT_LABELS = {
  metric: 'Metric (km, kg)',
  imperial: 'Imperial (mi, lb, fl oz)',
} satisfies Record<Settings['units'], string>;

const HOW_FAR_BACK_LABELS = {
  3: 'Last 3 days only',
  30: '30 days',
  90: '90 days',
  365: '1 year',
  1825: '5 years',
  everything: 'Everything',
} satisfies Record<Settings['howFarBack'], string>;

const METRIC_GROUPS = [...new Set(METRICS.map(({ group }) => group))];

const METRIC_NOTES: Record<string, string> = {
  heartRateZones: 'The zones that apply today. With activities on, also the time in each zone.',
  workouts: 'The planned workouts you did in an activity. Needs activities.',
  activityLocation:
    'Saves where each activity starts and ends. This can show where you live. Names of activities are always saved and can also contain a place.',
  originalFiles:
    'The file your watch recorded for each activity, as a zip. It can contain the full route. Needs activities.',
};

const intervalLabel = (hours: number): string => {
  if (hours === 0) {
    return 'Off';
  }

  return hours === 1 ? 'Every hour' : `Every ${hours} hours`;
};

type SettingTabInput = { store: SettingsStore; links: HelpLinks; syncNow: () => Promise<void> };

export class WristlogSettingTab extends PluginSettingTab {
  readonly #store: SettingsStore;
  readonly #links: HelpLinks;
  readonly #syncNow: () => Promise<void>;

  constructor(plugin: Plugin, { store, links, syncNow }: SettingTabInput) {
    super(plugin.app, plugin);
    this.#store = store;
    this.#links = links;
    this.#syncNow = syncNow;
  }

  override getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        name: 'Garmin key',
        desc: 'Create a personal API key in Garmin Connect, then add it here. Obsidian also asks for an ID: this is only a name you choose to find the key again, such as garmin-key. The key stays in secure storage on this device. What you choose here is sent to Garmin, so choose only your Garmin key.',
        render: (setting) => {
          setting.addComponent((element) =>
            new SecretComponent(this.app, element)
              .setValue(this.#store.current().garminKeyName)
              .onChange((garminKeyName) => this.#store.update({ garminKeyName })),
          );
        },
      },
      {
        name: 'Start import',
        desc: 'Check the settings below first. Nothing is imported until you press this button.',
        visible: () => !this.#store.current().isStarted,
        render: (setting) => {
          setting.addButton((button) =>
            button
              .setButtonText('Start import')
              .setCta()
              .onClick(() => this.#start()),
          );
        },
      },
      {
        name: 'Sync now',
        desc: 'Brings in new data and fills missing days.',
        visible: () => this.#store.current().isStarted,
        render: (setting) => {
          setting.addButton((button) =>
            button.setButtonText('Sync now').onClick(() => this.#syncNow()),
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
        name: 'How far back',
        desc: 'Each sync fills the days that are missing in this period. Older files stay.',
        control: { type: 'dropdown', key: 'howFarBack', options: HOW_FAR_BACK_LABELS },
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
      {
        type: 'group',
        heading: 'Help',
        items: [
          {
            name: 'Report a bug',
            desc: 'Opens a form on GitHub with your versions filled in. Issues are public, so leave out your key and your health data.',
            render: (setting) => {
              setting.addButton((button) =>
                button
                  .setButtonText('Report a bug')
                  .onClick(() => window.open(this.#links.reportBug)),
              );
            },
          },
          {
            name: 'Contact',
            desc: 'Opens the contact page of the person who makes Wristlog.',
            render: (setting) => {
              setting.addButton((button) =>
                button.setButtonText('Contact').onClick(() => window.open(this.#links.contact)),
              );
            },
          },
        ],
      },
    ];
  }

  async #start(): Promise<void> {
    // Without a key, the sync only asks for one.
    if (this.#store.current().garminKeyName) {
      await this.#store.update({ isStarted: true });
      this.refreshDomState();
    }

    await this.#syncNow();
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
