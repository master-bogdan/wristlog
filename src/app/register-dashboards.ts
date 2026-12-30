import type { Plugin } from 'obsidian';

import { DASHBOARDS, type DashboardSource, DashboardView } from '#modules/dashboards';

/** Adds the two dashboards, each with a command and an icon in the ribbon. */
export const registerDashboards = (plugin: Plugin, source: DashboardSource): void => {
  const { workspace } = plugin.app;

  for (const dashboard of DASHBOARDS) {
    const { type, title, icon } = dashboard;
    const open = async (): Promise<void> => {
      const leaf = workspace.getLeavesOfType(type)[0] ?? workspace.getLeaf('tab');
      await leaf.setViewState({ type, active: true });
      await workspace.revealLeaf(leaf);
    };

    plugin.registerView(type, (leaf) => new DashboardView(leaf, { dashboard, source }));
    plugin.addCommand({
      id: `open-${title.toLowerCase()}`,
      name: `Open ${title} dashboard`,
      callback: open,
    });
    plugin.addRibbonIcon(icon, `Open ${title} dashboard`, open);
  }
};
