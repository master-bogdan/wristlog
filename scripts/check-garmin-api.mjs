// Lists which fields Garmin returns for your account. It prints names and types, never values.
//
//   node scripts/check-garmin-api.mjs > garmin-fields.md
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { setTimeout as wait } from 'node:timers/promises';

import { garminFieldReport } from './garmin-fields.mjs';

const REQUEST_TIMEOUT_MS = 30_000;
const PAUSE_MS = 500;

/** Reads the key without showing it. An argument or variable could end up in the shell history. */
const askForKey = async () => {
  const hidden = new Writable({ write: (_chunk, _encoding, done) => done() });
  const prompt = createInterface({ input: process.stdin, output: hidden, terminal: true });
  // Input is already hidden here, so nothing typed after the prompt can show.
  process.stderr.write('Paste your Garmin Personal API key and press Enter (it stays hidden): ');
  const key = await prompt.question('');
  prompt.close();
  process.stderr.write('\nAsking Garmin…\n');

  return key.trim();
};

try {
  const report = await garminFieldReport({
    key: await askForKey(),
    now: new Date(),
    send: (url, options) =>
      fetch(url, {
        ...options,
        redirect: 'error',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }),
    pause: () => wait(PAUSE_MS),
  });
  process.stdout.write(report);
  process.stderr.write('Done. The list has field names only.\n');
} catch (error) {
  process.stderr.write(`Stopped: ${error.message}\n`);
  process.exitCode = 1;
}
