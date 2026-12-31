import type { Plugin } from 'obsidian';

import { CardBlockView, CardPicker, type DashboardSource } from '#modules/dashboards';

/** Shows cards in notes, and adds a command that inserts one. */
export const registerCards = (plugin: Plugin, source: DashboardSource): void => {
  plugin.registerMarkdownCodeBlockProcessor('wristlog', (text, element, context) => {
    context.addChild(new CardBlockView(element, { text, source }));
  });

  plugin.addCommand({
    id: 'insert-card',
    name: 'Insert card',
    editorCallback: (editor) => {
      new CardPicker(plugin.app, {
        metrics: source.preferences().metrics,
        onPick: (cardId) => {
          // A code block has to start on its own line.
          const lineBreak = editor.getCursor().ch > 0 ? '\n' : '';
          editor.replaceSelection(
            `${lineBreak}\`\`\`wristlog\ncard: ${cardId}\nperiod: today\n\`\`\`\n`,
          );
        },
      }).open();
    },
  });
};
