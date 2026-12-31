import obsidianmd from 'eslint-plugin-obsidianmd';
import promise from 'eslint-plugin-promise';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import architecture from './eslint.architecture.js';

export default defineConfig([
  globalIgnores(['main.js', 'coverage', 'package-lock.json', 'versions.json']),
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ['*.js', '*.mjs', 'manifest.json'],
          // Knows Node's types, which the plugin itself must not use.
          defaultProject: 'tests/tsconfig.json',
        },
        extraFileExtensions: ['.json'],
      },
    },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  ...obsidianmd.configs.recommended,
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    plugins: { '@typescript-eslint': tseslint.plugin, promise },
    rules: {
      curly: ['error', 'all'],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'max-depth': ['error', 3],
      'no-empty': 'error',
      'no-nested-ternary': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'IfStatement > LogicalExpression > LogicalExpression',
          message: 'Use at most two conditions in an if. Name the combined condition instead.',
        },
        {
          selector: 'CatchClause > BlockStatement[body.length=0]',
          message: 'Handle the error or rethrow it. A comment alone hides it.',
        },
      ],
      '@typescript-eslint/max-params': ['error', { max: 3 }],
      // No `any`, also where TypeScript would use it without saying so.
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unsafe-argument': 'error',
      '@typescript-eslint/no-unsafe-assignment': 'error',
      '@typescript-eslint/no-unsafe-call': 'error',
      '@typescript-eslint/no-unsafe-member-access': 'error',
      '@typescript-eslint/no-unsafe-return': 'error',
      'promise/prefer-await-to-then': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    rules: {
      'no-console': 'error',
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      '@typescript-eslint/explicit-module-boundary-types': 'error',
    },
  },
  ...architecture,
  {
    files: ['*.{js,mjs,ts}', 'tests/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: { 'obsidianmd/no-nodejs-modules': 'off' },
  },
]);
