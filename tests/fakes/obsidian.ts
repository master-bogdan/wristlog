import { vi } from 'vitest';

/** Stands in for Obsidian in tests. The real package has only types and nothing to run. */

type Control = {
  type: string;
  key: string;
  validate?: (value: string) => string | undefined;
};

type Definition = {
  name?: string;
  visible?: () => boolean;
  control?: Control;
  render?: (setting: Setting) => void;
  items?: Definition[];
};

type Request = { method: string; url: string; headers: Record<string, string> };

type Answer = { status: number; text: string; headers?: Record<string, string> };

/** The outside world a test controls and looks at. */
export const world = {
  /** Messages that stay until the person clicks them. */
  lastingNotices: [] as string[],
  files: new Map<string, string>(),
  secrets: new Map<string, string>(),
  notices: [] as string[],
  /** Every text of the message that stays open while an import runs. */
  progress: [] as string[],
  isProgressOpen: false,
  requests: [] as Request[],
  /** The window that is open. */
  window: null as Modal | null,
  garmin: (_request: Request): Answer => ({ status: 404, text: '' }),
};

export const resetWorld = (): void => {
  world.files.clear();
  world.secrets.clear();
  world.notices.length = 0;
  world.progress.length = 0;
  world.lastingNotices.length = 0;
  world.isProgressOpen = false;
  world.requests.length = 0;
  world.window = null;
};

type Response = Required<Answer> & { arrayBuffer: ArrayBuffer };

export const requestUrl = (request: Request): Promise<Response> => {
  world.requests.push(request);
  const { status, text, headers = {} } = world.garmin(request);

  return Promise.resolve({
    status,
    text,
    headers,
    arrayBuffer: new TextEncoder().encode(text).buffer,
  });
};

export const apiVersion = '1.16.2';
export const Platform = { isMacOS: false, isWin: false, isLinux: true };

export const normalizePath = (path: string): string => path.replace(/\/+/g, '/');

/** The few parts of Obsidian's element helpers that messages use. */
class FakeElement {
  readonly #text: string;
  readonly #children: FakeElement[] = [];

  constructor(text = '') {
    this.#text = text;
  }

  createDiv({ text }: { text?: string; cls?: string } = {}): FakeElement {
    const child = new FakeElement(text);
    this.#children.push(child);

    return child;
  }

  createSpan(options?: { text?: string }): FakeElement {
    return this.createDiv(options);
  }

  lines(): string[] {
    return [this.#text, ...this.#children.flatMap((child) => child.lines())].filter(Boolean);
  }
}

vi.stubGlobal('createFragment', (build: (fragment: FakeElement) => void) => {
  const fragment = new FakeElement();
  build(fragment);

  return fragment;
});

export const setIcon = (): void => undefined;

export class Notice {
  constructor(message: string | FakeElement, duration?: number) {
    if (message instanceof FakeElement) {
      const text = message.lines().join(' | ');
      world.notices.push(text);
      world.lastingNotices.push(...(duration === 0 ? [text] : []));
    } else if (duration === 0) {
      world.isProgressOpen = true;
      world.progress.push(message);
    } else {
      world.notices.push(message);
    }
  }

  setMessage(message: string): this {
    world.progress.push(message);

    return this;
  }

  hide(): void {
    world.isProgressOpen = false;
  }
}

class Button {
  press: () => unknown = () => undefined;

  setButtonText(): this {
    return this;
  }

  setCta(): this {
    return this;
  }

  onClick(listener: () => unknown): this {
    this.press = listener;

    return this;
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
  readonly button = new Button();

  addButton(build: (button: Button) => unknown): this {
    build(this.button);

    return this;
  }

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

  refreshDomState(): void {
    // The fake reads the definitions again each time, so there is nothing to refresh.
  }

  /** The buttons that come and go, when the person can see them now. */
  buttons(): string[] {
    return this.getSettingDefinitions()
      .filter(({ visible }) => visible?.())
      .flatMap(({ name }) => name ?? []);
  }

  async press(name: string): Promise<void> {
    const item = this.getSettingDefinitions()
      .flatMap((other) => other.items ?? [other])
      .find((other) => other.name === name && other.visible?.() !== false);

    if (!item?.render) {
      throw new Error(`There is no button "${name}".`);
    }

    const setting = new Setting();
    item.render(setting);
    await setting.button.press();
  }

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
  writeBinary: (path: string, content: ArrayBuffer) => {
    world.files.set(path, new TextDecoder().decode(content));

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

type Leaf = {
  type: string;
  view: ItemView | null;
  setViewState: (state: ViewState) => Promise<void>;
};
type ViewState = { type: string };

/** Obsidian adds these to every element. */
const withHelpers = (element: HTMLElement): HTMLElement =>
  Object.assign(element, {
    addClass: () => undefined,
    setCssProps: (props: Record<string, string>) => {
      for (const [name, value] of Object.entries(props)) {
        element.style.setProperty(name, value);
      }
    },
  });

export abstract class ItemView {
  readonly contentEl = withHelpers(document.createElement('div'));

  constructor() {
    // Obsidian asks for the type here, before the fields of the plugin's own class exist.
    this.getViewType();
  }

  abstract getViewType(): string;
  abstract onOpen(): Promise<void>;

  register(): void {
    // A closed tab is not part of these tests.
  }
}

type FileListener = (file: { path: string }) => void;

export const debounce = (run: () => void, wait: number): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | undefined;

  return () => {
    clearTimeout(timer);
    timer = setTimeout(run, wait);
  };
};

type Editor = { getCursor: () => { ch: number }; replaceSelection: (text: string) => void };
type Command = {
  name: string;
  callback?: () => Promise<void>;
  editorCallback?: (editor: Editor) => void;
};
/** Where a code block is in its note. Obsidian doesn't always know. */
type Section = { text: string; lineStart: number; lineEnd: number };
type BlockContext = {
  sourcePath: string;
  addChild: (child: MarkdownRenderChild) => void;
  getSectionInfo: () => Section | null;
};
type BlockProcessor = (text: string, element: HTMLElement, context: BlockContext) => void;

export abstract class MarkdownRenderChild {
  readonly containerEl: HTMLElement;
  readonly #whenUnloaded: (() => void)[] = [];

  constructor(element: HTMLElement) {
    this.containerEl = withHelpers(element);
  }

  abstract onload(): void;
  abstract onunload(): void;

  register(listener: () => void): void {
    this.#whenUnloaded.push(listener);
  }

  unload(): void {
    this.#whenUnloaded.forEach((listener) => listener());
    this.onunload();
  }
}

export abstract class Modal {
  readonly modalEl = withHelpers(document.createElement('div'));
  readonly contentEl = withHelpers(document.createElement('div'));
  title = '';

  abstract onOpen(): void;
  abstract onClose(): void;

  setTitle(title: string): this {
    this.title = title;

    return this;
  }

  open(): void {
    world.window = this;
    this.onOpen();
  }

  close(): void {
    world.window = null;
    this.onClose();
  }
}

export class Plugin {
  readonly #fileListeners: FileListener[] = [];
  readonly #views = new Map<string, (leaf: Leaf) => ItemView>();
  readonly leaves: Leaf[] = [];
  readonly app = {
    vault: {
      adapter,
      on: (_event: 'create' | 'modify', listener: FileListener) =>
        this.#fileListeners.push(listener),
      getFileByPath: (path: string) => (world.files.has(path) ? { path } : null),
      process: (file: { path: string }, change: (content: string) => string) => {
        world.files.set(file.path, change(world.files.get(file.path) ?? ''));

        return Promise.resolve();
      },
    },
    secretStorage: { getSecret: (name: string) => world.secrets.get(name) ?? null },
    workspace: {
      onLayoutReady: (listener: () => void) => this.#whenReady.push(listener),
      getLeavesOfType: (type: string) => this.leaves.filter((leaf) => leaf.type === type),
      getLeaf: () => this.#newLeaf(),
      revealLeaf: () => Promise.resolve(),
      on: () => undefined,
    },
  };
  readonly tabs: PluginSettingTab[] = [];
  readonly #commands = new Map<string, Command>();
  readonly #blocks = new Map<string, BlockProcessor>();
  readonly #whenReady: (() => void)[] = [];
  readonly #whenUnloaded: (() => void)[] = [];
  readonly manifest = { version: '0.1.0' };
  /** Obsidian calls this when another device changed the settings. */
  onExternalSettingsChange?: () => Promise<void>;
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

  addCommand(command: Command): void {
    this.#commands.set(command.name, command);
  }

  registerMarkdownCodeBlockProcessor(language: string, processor: BlockProcessor): void {
    this.#blocks.set(language, processor);
  }

  /** Opens a note with one code block. Its text is given without the fences. */
  openNote(language: string, text: string, section: Section | null = null): MarkdownRenderChild {
    const children: MarkdownRenderChild[] = [];
    this.#blocks.get(language)?.(text, document.createElement('div'), {
      sourcePath: 'Note.md',
      addChild: (child) => children.push(child),
      getSectionInfo: () => section,
    });
    const [child] = children;

    if (!child) {
      throw new Error(`Nothing draws "${language}" blocks.`);
    }

    child.onload();

    return child;
  }

  register(listener: () => void): void {
    this.#whenUnloaded.push(listener);
  }

  /** The person turns the plugin off. */
  unload(): void {
    this.#whenUnloaded.forEach((listener) => listener());
  }

  registerView(type: string, create: (leaf: Leaf) => ItemView): void {
    this.#views.set(type, create);
  }

  addRibbonIcon(): void {
    // The icon runs the same function as the command.
  }

  #newLeaf(): Leaf {
    const leaf: Leaf = {
      type: '',
      view: null,
      setViewState: async ({ type }) => {
        if (leaf.type !== type) {
          leaf.type = type;
          leaf.view = this.#views.get(type)?.(leaf) ?? null;
          await leaf.view?.onOpen();
        }
      },
    };
    this.leaves.push(leaf);

    return leaf;
  }

  registerEvent(): void {
    // Obsidian stops listening on unload.
  }

  /** Obsidian Sync writes a file that came from another device. */
  receiveFile(path: string, content: string): void {
    world.files.set(path, content);
    this.#fileListeners.forEach((listener) => listener({ path }));
  }

  registerInterval(timer: number): number {
    return timer;
  }

  /** Runs a command from the command palette. */
  async run(name: string): Promise<void> {
    const command = this.#commands.get(name)?.callback;

    if (!command) {
      throw new Error(`There is no command "${name}".`);
    }

    await command();
  }

  /** Runs a command in a note that already has some text. Returns the new text. */
  runInNote(name: string, text: string): { text: () => string } {
    let note = text;
    this.#commands.get(name)?.editorCallback?.({
      getCursor: () => ({ ch: note.length - (note.lastIndexOf('\n') + 1) }),
      replaceSelection: (added) => {
        note += added;
      },
    });

    return { text: () => note };
  }

  /** Obsidian has finished opening the vault. */
  layoutReady(): void {
    this.#whenReady.forEach((listener) => listener());
  }
}
