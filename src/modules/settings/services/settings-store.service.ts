import { parseSettings, type Settings } from './settings-schema.service.ts';

/** Where settings are kept. The app passes in Obsidian's version, and tests pass in a fake. */
export type SettingsStorage = {
  load: () => Promise<unknown>;
  save: (settings: Settings) => Promise<void>;
};

export type SettingsStore = {
  current: () => Settings;
  update: (changes: Partial<Record<keyof Settings, unknown>>) => Promise<void>;
  /** Reads the settings again, after something else changed them. */
  reload: () => Promise<void>;
};

export const createSettingsStore = async (storage: SettingsStorage): Promise<SettingsStore> => {
  let settings = parseSettings(await storage.load());

  return {
    current: () => settings,
    update: async (changes) => {
      settings = parseSettings({ ...settings, ...changes });
      await storage.save(settings);
    },
    reload: async () => {
      settings = parseSettings(await storage.load());
    },
  };
};
