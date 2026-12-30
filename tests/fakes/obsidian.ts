/** Stands in for Obsidian in tests. The real package has only types and nothing to run. */

type Control = {
  type: string;
  key: string;
  validate?: (value: string) => string | undefined;
};

type Definition = {
  name?: string;
  control?: Control;
  render?: (setting: Setting) => void;
  items?: Definition[];
};

type Request = { method: string; url: string; headers: Record<string, string> };

/** The outside world a test controls and looks at. */
export const world = {
  files: new Map<string, string>(),
  secrets: new Map<string, string>(),
  notices: [] as string[],
  requests: [] as Request[],
  garmin: (_request: Request): { status: number; text: string } => ({ status: 404, text: '' }),
};

export const resetWorld = (): void => {
  world.files.clear();
  world.secrets.clear();
  world.notices.length = 0;
  world.requests.length = 0;
};

export const requestUrl = (request: Request): Promise<{ status: number; text: string }> => {
  world.requests.push(request);

  return Promise.resolve(world.garmin(request));
};

export const normalizePath = (path: string): string => path.replace(/\/+/g, '/');

export class Notice {
  constructor(message: string) {
    world.notices.push(message);
  }
}

export class SecretComponent {
  static pick: (name: string) => unknown = () => undefined;

  setValue(): this {
    return this;
  }

  onChange(listener: (name: string) => unknown): this {
    SecretComponent.pick = listener;

    return this;
  }
}

export class Setting {
  addComponent(build: (element: object) => unknown): this {
    build({});

    return this;
  }
}

export abstract class PluginSettingTab {
  readonly app: object;

  constructor(app: object) {
    this.app = app;
  }

  abstract getSettingDefinitions(): Definition[];
  abstract getControlValue(key: string): unknown;
  abstract setControlValue(key: string, value: unknown): Promise<void>;

  #controls(): [string, Control][] {
    return this.getSettingDefinitions()
      .flatMap((item) => item.items ?? [item])
      .flatMap(({ name, control }) => (name && control ? [[name, control]] : []));
  }

  /** What the settings page shows, by setting name. */
  shown(): Record<string, unknown> {
    return Object.fromEntries(
      this.#controls().map(([name, { key }]) => [name, this.getControlValue(key)]),
    );
  }

  /** Changes a setting the way Obsidian does. Returns the message shown when it is refused. */
  async change(name: string, value: string | boolean): Promise<string | undefined> {
    const control = this.#controls().find(([label]) => label === name)?.[1];

    if (!control) {
      throw new Error(`"${name}" is not on the settings page.`);
    }

    const problem = control.validate?.(String(value));

    if (!problem) {
      await this.setControlValue(control.key, value);
    }

    return problem;
  }

  /** Chooses an entry of the secure storage as the Garmin key. */
  async chooseKey(name: string): Promise<void> {
    this.getSettingDefinitions().forEach((item) => item.render?.(new Setting()));
    await SecretComponent.pick(name);
  }
}

const adapter = {
  exists: (path: string) =>
    Promise.resolve([...world.files.keys()].some((file) => `${file}/`.startsWith(`${path}/`))),
  read: (path: string) => Promise.resolve(world.files.get(path) ?? ''),
  write: (path: string, content: string) => {
    world.files.set(path, content);

    return Promise.resolve();
  },
  mkdir: () => Promise.resolve(),
  list: (folder: string) => {
    const below = [...world.files.keys()]
      .filter((file) => file.startsWith(`${folder}/`))
      .map((file) => file.slice(folder.length + 1));
    const folders = below.filter((path) => path.includes('/')).map((path) => path.split('/')[0]);

    return Promise.resolve({
      files: below.filter((path) => !path.includes('/')).map((path) => `${folder}/${path}`),
      folders: [...new Set(folders)].map((name) => `${folder}/${name}`),
    });
  },
};

export class Plugin {
  readonly app = {
    vault: { adapter },
    secretStorage: { getSecret: (name: string) => world.secrets.get(name) ?? null },
    workspace: { onLayoutReady: (listener: () => void) => this.#whenReady.push(listener) },
  };
  readonly tabs: PluginSettingTab[] = [];
  readonly #commands = new Map<string, () => Promise<void>>();
  readonly #whenReady: (() => void)[] = [];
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

  addCommand({ name, callback }: { name: string; callback: () => Promise<void> }): void {
    this.#commands.set(name, callback);
  }

  registerInterval(timer: number): number {
    return timer;
  }

  /** Runs a command from the command palette. */
  async run(name: string): Promise<void> {
    const command = this.#commands.get(name);

    if (!command) {
      throw new Error(`There is no command "${name}".`);
    }

    await command();
  }

  /** Obsidian has finished opening the vault. */
  layoutReady(): void {
    this.#whenReady.forEach((listener) => listener());
  }
}
