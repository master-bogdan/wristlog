import { type MarkdownPostProcessorContext, Notice, type Plugin } from 'obsidian';

import {
  blockAt,
  type DashboardSource,
  replaceBlock,
  WidgetView,
  WidgetWindow,
  writeWidget,
} from '#modules/dashboards';

/** Shows widgets in notes, with a command that inserts one and a pencil that changes it. */
export const registerWidgets = (plugin: Plugin, source: DashboardSource): void => {
  const { vault } = plugin.app;

  /** Finds the code block of a widget, so that it can be replaced later. */
  const blockOf = (
    element: HTMLElement,
    context: MarkdownPostProcessorContext,
  ): ((text: string) => Promise<boolean>) | null => {
    const place = context.getSectionInfo(element);
    const file = vault.getFileByPath(context.sourcePath);

    if (!place || !file) {
      return null;
    }

    const from = blockAt(place.text, place);

    if (from === null) {
      return null;
    }

    return async (to) => {
      let isReplaced = false;
      await vault.process(file, (note) => {
        const changed = replaceBlock(note, place, { from, to });
        isReplaced = changed !== null;

        return changed ?? note;
      });

      return isReplaced;
    };
  };

  plugin.registerMarkdownCodeBlockProcessor('wristlog', (text, element, context) => {
    context.addChild(
      new WidgetView(element, {
        text,
        source,
        onEdit: (widget) => {
          const replace = blockOf(element, context);

          if (!replace) {
            new Notice('Wristlog can’t change this widget here. Edit its code block instead.');

            return;
          }

          const save = async (block: string): Promise<void> => {
            if (!(await replace(block))) {
              new Notice('This note has changed in the meantime, so the widget was not saved.');
            }
          };

          new WidgetWindow(plugin.app, {
            source,
            widget,
            onDone: (changed) => void save(writeWidget(changed)),
          }).open();
        },
      }),
    );
  });

  plugin.addCommand({
    // From the time when it inserted only cards. A new one would lose people's shortcuts.
    id: 'insert-card',
    name: 'Insert widget',
    editorCallback: (editor) => {
      new WidgetWindow(plugin.app, {
        source,
        onDone: (widget) => {
          // A code block has to start on its own line.
          const lineBreak = editor.getCursor().ch > 0 ? '\n' : '';
          editor.replaceSelection(`${lineBreak}${writeWidget(widget)}\n`);
        },
      }).open();
    },
  });
};
