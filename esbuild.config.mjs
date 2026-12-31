import { build, context } from 'esbuild';
import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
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

/**
 * The packages ask for their license text in every copy, and people get only main.js.
 * @param {import('esbuild').Metafile} metafile
 */
const licensesOf = ({ inputs }) => {
  const packages = new Set(
    Object.keys(inputs).flatMap(
      (path) => /^node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(path)?.[1] ?? [],
    ),
  );
  const texts = [...packages].sort().map((name) => {
    const file = readdirSync(`node_modules/${name}`).find((other) => /^licen[cs]e/i.test(other));

    if (!file) {
      throw new Error(`${name} is bundled but has no license file.`);
    }

    return `${name}\n\n${readFileSync(`node_modules/${name}/${file}`, 'utf8').trim()}`;
  });

  return `/*\nWristlog contains these packages:\n\n${texts.join('\n\n---\n\n')}\n*/\n`;
};

if (isProduction) {
  const { metafile } = await build({ ...options, metafile: true });
  appendFileSync(options.outfile, licensesOf(metafile));
} else {
  const watcher = await context(options);
  await watcher.watch();
}
