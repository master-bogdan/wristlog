import type { Plugin } from 'obsidian';

import { createVaultFiles, sendRequest } from '#infra';
import type { DashboardSource } from '#modules/dashboards';
import { connectToGarmin } from '#modules/garmin';
import { chosenMetrics } from '#modules/metrics';
import { createSettingsStore, WristlogSettingTab } from '#modules/settings';
import { createDailyValuesRepository, createRawDataRepository } from '#modules/storage';
import { createSync } from '#modules/sync';

import { helpLinks } from './help-links.ts';

import { registerDashboards } from './register-dashboards.ts';
import { registerSync } from './register-sync.ts';
import { registerWidgets } from './register-widgets.ts';
import { watchChanges } from './watch-changes.ts';

/**
 * The only place where modules meet Obsidian and each other: build what a module needs, then pass
 * it in. Register anything that must stop through `plugin`, so Obsidian cleans it up on unload.
 */
export const startApp = async (plugin: Plugin): Promise<void> => {
  const { vault, secretStorage } = plugin.app;
  const listeners = new Set<() => void>();
  const announceChange = (): void => listeners.forEach((listener) => listener());
  const settings = await createSettingsStore({
    load: () => plugin.loadData(),
    save: async (values) => {
      await plugin.saveData(values);
      announceChange();
    },
  });
  const links = helpLinks(plugin.manifest.version);
  const files = createVaultFiles(vault.adapter);
  const dataFolder = (): string => settings.current().dataFolder;
  const readKey = (): string | null => {
    const { garminKeyName } = settings.current();

    return garminKeyName ? secretStorage.getSecret(garminKeyName) : null;
  };

  const dailyValues = createDailyValuesRepository(files, dataFolder);
  const sync = createSync({
    connect: () => connectToGarmin(sendRequest, readKey() ?? ''),
    metrics: () => chosenMetrics(settings.current().metrics),
    daysBack: () => {
      const { howFarBack } = settings.current();

      return howFarBack === 'everything' ? Infinity : Number(howFarBack);
    },
    rawData: createRawDataRepository(files, dataFolder),
    dailyValues,
  });

  const syncNow = registerSync(plugin, { sync, settings, readKey, onFinished: announceChange });
  plugin.addSettingTab(new WristlogSettingTab(plugin, { store: settings, links, syncNow }));
  watchChanges(plugin, {
    dataFolder,
    reloadSettings: settings.reload,
    onChange: announceChange,
  });
  const source: DashboardSource = {
    links,
    readDays: dailyValues.readDays,
    preferences: () => {
      const { metrics, units, dashboards } = settings.current();

      return { metrics: chosenMetrics(metrics), units, dashboards };
    },
    saveDashboards: (dashboards) => settings.update({ dashboards }),
    onChange: (listener) => {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
  };
  registerDashboards(plugin, source);
  registerWidgets(plugin, source);
};
