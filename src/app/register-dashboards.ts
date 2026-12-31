import type { Plugin } from 'obsidian';

import { DASHBOARDS_VIEW, type DashboardSource, DashboardsView } from '#modules/dashboards';

/** Adds the dashboards tab, with a command and an icon in the ribbon to open it. */
export const registerDashboards = (plugin: Plugin, source: DashboardSource): void => {
  const { workspace } = plugin.app;

  const open = async (): Promise<void> => {
    const leaf = workspace.getLeavesOfType(DASHBOARDS_VIEW)[0] ?? workspace.getLeaf('tab');
    await leaf.setViewState({ type: DASHBOARDS_VIEW, active: true });
    await workspace.revealLeaf(leaf);
  };

  plugin.registerView(DASHBOARDS_VIEW, (leaf) => new DashboardsView(leaf, source));
  plugin.addCommand({ id: 'open-dashboards', name: 'Open dashboards', callback: open });
  plugin.addRibbonIcon('watch', 'Open Wristlog dashboards', open);
};
