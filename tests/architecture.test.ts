import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

import architecture from '../eslint.architecture.js';

const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [
    { files: ['**/*.ts'], languageOptions: { parser: tseslint.parser } },
    ...architecture,
  ],
});

const brokenRules = async (filePath: string, code: string): Promise<(string | null)[]> => {
  const [result] = await eslint.lintText(code, { filePath });

  return result?.messages.map(({ ruleId }) => ruleId) ?? [];
};

const importing = (specifier: string) => `import * as other from '${specifier}';\nvoid other;\n`;

const PATHS = 'import-x/no-restricted-paths';
const IMPORTS = 'no-restricted-imports';

describe('module boundaries', () => {
  it.each([
    {
      name: 'common importing a module',
      filePath: 'src/common/a.ts',
      specifier: '#modules/metrics',
      rule: PATHS,
    },
    {
      name: 'infra importing a module',
      filePath: 'src/infra/a.ts',
      specifier: '#modules/metrics',
      rule: PATHS,
    },
    {
      name: 'metrics importing another module',
      filePath: 'src/modules/metrics/a.ts',
      specifier: '#modules/garmin',
      rule: PATHS,
    },
    {
      name: 'garmin importing storage',
      filePath: 'src/modules/garmin/a.ts',
      specifier: '#modules/storage',
      rule: PATHS,
    },
    {
      name: 'storage importing garmin',
      filePath: 'src/modules/storage/a.ts',
      specifier: '#modules/garmin',
      rule: PATHS,
    },
    {
      name: 'sync importing dashboards',
      filePath: 'src/modules/sync/a.ts',
      specifier: '#modules/dashboards',
      rule: PATHS,
    },
    {
      name: 'dashboards importing garmin',
      filePath: 'src/modules/dashboards/a.ts',
      specifier: '#modules/garmin',
      rule: PATHS,
    },
    {
      name: 'settings importing sync',
      filePath: 'src/modules/settings/a.ts',
      specifier: '#modules/sync',
      rule: PATHS,
    },
    {
      name: 'a module importing infra',
      filePath: 'src/modules/garmin/a.ts',
      specifier: '#infra',
      rule: PATHS,
    },
    {
      name: 'main importing a module',
      filePath: 'src/main.ts',
      specifier: '#modules/sync',
      rule: PATHS,
    },
    {
      name: 'garmin using Obsidian',
      filePath: 'src/modules/garmin/a.ts',
      specifier: 'obsidian',
      rule: IMPORTS,
    },
    {
      name: 'dashboards using Obsidian outside a view',
      filePath: 'src/modules/dashboards/a.ts',
      specifier: 'obsidian',
      rule: IMPORTS,
    },
    {
      name: 'any file importing full Zod',
      filePath: 'src/infra/a.ts',
      specifier: 'zod',
      rule: IMPORTS,
    },
  ])('rejects $name', async ({ filePath, specifier, rule }) => {
    expect(await brokenRules(filePath, importing(specifier))).toEqual([rule]);
  });

  it('rejects z.core, which pulls in all of Zod', async () => {
    const code = "import * as z from 'zod/mini';\n\nexport const core = z.core;\n";

    expect(await brokenRules('src/modules/garmin/a.ts', code)).toEqual([
      'no-restricted-properties',
    ]);
  });

  it.each([
    {
      name: 'garmin importing metrics',
      filePath: 'src/modules/garmin/a.ts',
      specifier: '#modules/metrics',
    },
    {
      name: 'sync importing garmin',
      filePath: 'src/modules/sync/a.ts',
      specifier: '#modules/garmin',
    },
    {
      name: 'dashboards importing storage',
      filePath: 'src/modules/dashboards/a.ts',
      specifier: '#modules/storage',
    },
    {
      name: 'a module importing common',
      filePath: 'src/modules/storage/a.ts',
      specifier: '#common',
    },
    { name: 'app importing a module', filePath: 'src/app/a.ts', specifier: '#modules/sync' },
    { name: 'app importing infra', filePath: 'src/app/a.ts', specifier: '#infra' },
    { name: 'main importing app', filePath: 'src/main.ts', specifier: '#app' },
    { name: 'infra using Obsidian', filePath: 'src/infra/a.ts', specifier: 'obsidian' },
    {
      name: 'a dashboard view using Obsidian',
      filePath: 'src/modules/dashboards/views/a.ts',
      specifier: 'obsidian',
    },
  ])('allows $name', async ({ filePath, specifier }) => {
    expect(await brokenRules(filePath, importing(specifier))).toEqual([]);
  });

  it('rejects direct network access', async () => {
    const code = "void fetch('https://example.com');\n";

    expect(await brokenRules('src/modules/garmin/a.ts', code)).toEqual(['no-restricted-globals']);
  });
});
