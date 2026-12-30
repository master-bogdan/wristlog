import type { Plugin } from 'obsidian';

import { createSettingsStore, WristlogSettingTab } from '#modules/settings';

/**
 * The only place where modules meet Obsidian and each other: build what a module needs, then pass
 * it in. Register anything that must stop through `plugin`, so Obsidian cleans it up on unload.
 */
export const startApp = async (plugin: Plugin): Promise<void> => {
  const settings = await createSettingsStore({
    load: () => plugin.loadData(),
    save: (values) => plugin.saveData(values),
  });

  plugin.addSettingTab(new WristlogSettingTab(plugin, settings));
};
