import { readFileSync, writeFileSync } from 'node:fs';

// Runs from `npm run release`, after npm has updated package.json.
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

const { version } = readJson('package.json');
const manifest = readJson('manifest.json');
const versions = { ...readJson('versions.json'), [version]: manifest.minAppVersion };

writeFileSync('manifest.json', `${JSON.stringify({ ...manifest, version }, null, 2)}\n`);
writeFileSync('versions.json', `${JSON.stringify(versions, null, 2)}\n`);
