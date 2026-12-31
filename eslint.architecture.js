import { createNodeResolver, importX } from 'eslint-plugin-import-x';
import { defineConfig } from 'eslint/config';

/**
 * Which other modules each module may import. Keep in step with docs/architecture.md.
 * @type {Record<string, string[]>}
 */
const ALLOWED_MODULES = {
  metrics: [],
  garmin: ['metrics'],
  storage: ['metrics'],
  sync: ['garmin', 'storage', 'metrics'],
  dashboards: ['storage', 'metrics'],
  settings: ['metrics'],
};

const COMMON_ENTRY = './common/index.ts';
/** @param {string[]} names */
const moduleEntries = (names) => names.map((name) => `./modules/${name}/index.ts`);

const moduleZones = Object.entries(ALLOWED_MODULES).map(([name, allowed]) => ({
  target: `./src/modules/${name}`,
  from: './src',
  except: [`./modules/${name}`, COMMON_ENTRY, ...moduleEntries(allowed)],
  message: `"${name}" may import only #common${allowed.map((other) => `, #modules/${other}`).join('')}.`,
}));

const outerZones = [
  {
    target: './src/common',
    from: './src',
    except: ['./common'],
    message: '"common" imports nothing else in the project.',
  },
  {
    target: './src/infra',
    from: './src',
    except: ['./infra', COMMON_ENTRY],
    message: '"infra" may import only #common.',
  },
  {
    target: './src/app',
    from: './src',
    except: [
      './app',
      './infra/index.ts',
      COMMON_ENTRY,
      ...moduleEntries(Object.keys(ALLOWED_MODULES)),
    ],
    message: 'Import a module only through its index.ts.',
  },
  {
    target: './src/main.ts',
    from: './src',
    except: ['./app/index.ts'],
    message: 'main.ts only starts and stops the app.',
  },
];

const FULL_ZOD = { name: 'zod', message: "Import 'zod/mini'. The full package adds over 400 KB." };
const ALL_ZOD_CORE = {
  object: 'z',
  property: 'core',
  message: "It adds over 350 KB. Import what you need from 'zod/v4/core'.",
};
const OBSIDIAN = {
  name: 'obsidian',
  message: 'Only main.ts, app, infra and the views in dashboards and settings may use Obsidian.',
};
const NETWORK_GLOBALS = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'].map((name) => ({
  name,
  message: 'All network access goes through src/infra.',
}));

export default defineConfig([
  {
    name: 'wristlog/module-boundaries',
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'import-x': importX },
    settings: {
      'import-x/extensions': ['.ts', '.tsx'],
      'import-x/parsers': { '@typescript-eslint/parser': ['.ts', '.tsx'] },
      'import-x/resolver-next': [createNodeResolver({ extensions: ['.ts', '.tsx', '.js'] })],
    },
    rules: {
      'import-x/no-restricted-paths': ['error', { zones: [...outerZones, ...moduleZones] }],
      'import-x/no-cycle': 'error',
      'no-restricted-imports': ['error', { paths: [FULL_ZOD, OBSIDIAN] }],
      'no-restricted-globals': ['error', ...NETWORK_GLOBALS],
      'no-restricted-properties': ['error', ALL_ZOD_CORE],
    },
  },
  {
    name: 'wristlog/obsidian-edges',
    files: [
      'src/main.ts',
      'src/{app,infra}/**/*.{ts,tsx}',
      'src/modules/{dashboards,settings}/views/**/*.{ts,tsx}',
    ],
    rules: { 'no-restricted-imports': ['error', { paths: [FULL_ZOD] }] },
  },
]);
