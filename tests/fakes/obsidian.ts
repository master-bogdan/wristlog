/** Stands in for Obsidian in tests. The real package has only types and nothing to run. */

type Definition = {
  name: string;
  control: {
    key: string;
    options?: Record<string, string>;
    validate?: (value: string) => string | undefined;
  };
};

export abstract class PluginSettingTab {
  abstract getSettingDefinitions(): Definition[];
  abstract getControlValue(key: string): string;
  abstract setControlValue(key: string, value: unknown): Promise<void>;

  /** What the settings page shows, by setting name. */
  shown(): Record<string, string> {
    return Object.fromEntries(
      this.getSettingDefinitions().map(({ name, control }) => [
        name,
        this.getControlValue(control.key),
      ]),
    );
  }

  /** Changes a setting the way Obsidian does. Returns the message shown when it is refused. */
  async change(name: string, value: string): Promise<string | undefined> {
    const control = this.getSettingDefinitions().find((item) => item.name === name)?.control;

    if (!control) {
      throw new Error(`"${name}" is not on the settings page.`);
    }

    const problem = control.validate?.(value);

    if (!problem) {
      await this.setControlValue(control.key, value);
    }

    return problem;
  }
}

export class Plugin {
  readonly app = {};
  readonly tabs: PluginSettingTab[] = [];
  saved: unknown = null;

  onload(): Promise<void> {
    return Promise.resolve();
  }

  loadData(): Promise<unknown> {
    return Promise.resolve(this.saved);
  }

  saveData(data: unknown): Promise<void> {
    this.saved = data;

    return Promise.resolve();
  }

  addSettingTab(tab: PluginSettingTab): void {
    this.tabs.push(tab);
  }
}
