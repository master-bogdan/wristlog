import { build, context } from 'esbuild';
import { builtinModules } from 'node:module';

const isProduction = process.argv.includes('production');

const options = {
  entryPoints: ['src/main.ts'],
  outfile: 'main.js',
  bundle: true,
  format: 'cjs',
  target: 'es2022',
  // Obsidian provides these at runtime.
  external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*', ...builtinModules],
  define: { 'process.env.NODE_ENV': JSON.stringify(isProduction ? 'production' : 'development') },
  minify: isProduction,
  sourcemap: isProduction ? false : 'inline',
  logLevel: 'info',
};

if (isProduction) {
  await build(options);
} else {
  const watcher = await context(options);
  await watcher.watch();
}
