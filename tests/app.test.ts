import { describe, expect, it } from 'vitest';

import WristlogPlugin from '../src/main.ts';
import { Plugin, type PluginSettingTab } from './fakes/obsidian.ts';

type Started = { plugin: Plugin; page: PluginSettingTab };

/** Starts the real plugin, with its real wiring, on the fake Obsidian. */
const startPlugin = async (saved: unknown = null): Promise<Started> => {
  const plugin: unknown = Reflect.construct(WristlogPlugin, []);

  if (!(plugin instanceof Plugin)) {
    throw new Error('The plugin must extend the Obsidian Plugin class.');
  }

  plugin.saved = saved;
  await plugin.onload();
  const [page] = plugin.tabs;

  if (!page) {
    throw new Error('The plugin added no settings page.');
  }

  return { plugin, page };
};

describe('Wristlog in Obsidian', () => {
  it('starts with the defaults', async () => {
    const { page } = await startPlugin();

    expect(page.shown()).toEqual({
      'Data folder': 'Wristlog',
      Units: 'metric',
      'Automatic sync': '6',
    });
  });

  it('starts with saved settings', async () => {
    const saved = { dataFolder: 'Health', units: 'imperial', syncIntervalHours: 0 };
    const { page } = await startPlugin(saved);

    expect(page.shown()).toEqual({
      'Data folder': 'Health',
      Units: 'imperial',
      'Automatic sync': '0',
    });
  });

  it('saves changes', async () => {
    const { plugin, page } = await startPlugin();

    await page.change('Data folder', 'Health/Garmin');
    await page.change('Units', 'imperial');
    await page.change('Automatic sync', '24');

    expect(plugin.saved).toEqual({
      dataFolder: 'Health/Garmin',
      units: 'imperial',
      syncIntervalHours: 24,
    });
  });

  it('refuses a folder outside the vault', async () => {
    const { plugin, page } = await startPlugin();

    expect(await page.change('Data folder', '../private')).toBe(
      'Choose a folder inside your vault.',
    );
    expect(plugin.saved).toBeNull();
  });
});
