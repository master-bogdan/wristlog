import type { Plugin } from 'obsidian';

import { createVaultFiles, sendRequest } from '#infra';
import { connectToGarmin } from '#modules/garmin';
import { chosenMetrics } from '#modules/metrics';
import { createSettingsStore, WristlogSettingTab } from '#modules/settings';
import { createDailyValuesRepository, createRawDataRepository } from '#modules/storage';
import { createSync } from '#modules/sync';

import { registerSync } from './register-sync.ts';

/**
 * The only place where modules meet Obsidian and each other: build what a module needs, then pass
 * it in. Register anything that must stop through `plugin`, so Obsidian cleans it up on unload.
 */
export const startApp = async (plugin: Plugin): Promise<void> => {
  const { vault, secretStorage } = plugin.app;
  const settings = await createSettingsStore({
    load: () => plugin.loadData(),
    save: (values) => plugin.saveData(values),
  });
  const files = createVaultFiles(vault.adapter);
  const dataFolder = (): string => settings.current().dataFolder;
  const readKey = (): string | null => {
    const { garminKeyName } = settings.current();

    return garminKeyName ? secretStorage.getSecret(garminKeyName) : null;
  };

  const sync = createSync({
    connect: () => connectToGarmin(sendRequest, readKey() ?? ''),
    metrics: () => chosenMetrics(settings.current().metrics),
    daysBack: () => {
      const { howFarBack } = settings.current();

      return howFarBack === 'everything' ? Infinity : Number(howFarBack);
    },
    rawData: createRawDataRepository(files, dataFolder),
    dailyValues: createDailyValuesRepository(files, dataFolder),
  });

  const syncNow = registerSync(plugin, { sync, settings, readKey });
  plugin.addSettingTab(new WristlogSettingTab(plugin, { store: settings, syncNow }));
};
