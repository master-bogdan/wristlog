import { readFileSync, writeFileSync } from 'node:fs';
import * as z from 'zod/mini';

// Runs from `npm run release`, after npm has updated package.json.
const jsonObject = z.record(z.string(), z.unknown());
/** @param {string} path */
const readJson = (path) => jsonObject.parse(JSON.parse(readFileSync(path, 'utf8')));

const version = z.string().parse(readJson('package.json').version);
const manifest = readJson('manifest.json');
const versions = { ...readJson('versions.json'), [version]: manifest.minAppVersion };

writeFileSync('manifest.json', `${JSON.stringify({ ...manifest, version }, null, 2)}\n`);
writeFileSync('versions.json', `${JSON.stringify(versions, null, 2)}\n`);
