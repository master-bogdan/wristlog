import { debounce, type Plugin, type TAbstractFile } from 'obsidian';

import { currentDay } from '#common';

/** Files arrive one after the other, so this waits until it is quiet. */
const QUIET_MS = 1000;
const CHECK_DAY_EVERY_MS = 60_000;

type WatchChangesInput = {
  dataFolder: () => string;
  reloadSettings: () => Promise<void>;
  onChange: () => void;
};

/**
 * Notices what this plugin didn't do itself: another device changed data or settings and
 * Obsidian Sync brought them here, the theme changed or a new day started.
 */
export const watchChanges = (
  plugin: Plugin,
  { dataFolder, reloadSettings, onChange }: WatchChangesInput,
): void => {
  const { vault, workspace } = plugin.app;
  const announceSoon = debounce(onChange, QUIET_MS, true);
  const checkFile = ({ path }: TAbstractFile): void => {
    if (path.startsWith(`${dataFolder()}/daily/`)) {
      announceSoon();
    }
  };

  // Until then, Obsidian also reports every file it finds as created.
  workspace.onLayoutReady(() => {
    plugin.registerEvent(vault.on('create', checkFile));
    plugin.registerEvent(vault.on('modify', checkFile));
  });

  plugin.registerEvent(workspace.on('css-change', onChange));
  plugin.onExternalSettingsChange = async () => {
    await reloadSettings();
    onChange();
  };

  let shownDay = currentDay();
  const checkDay = (): void => {
    if (shownDay !== currentDay()) {
      shownDay = currentDay();
      onChange();
    }
  };
  plugin.registerInterval(window.setInterval(checkDay, CHECK_DAY_EVERY_MS));
};
