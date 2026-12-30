import { requestUrl } from 'obsidian';

import type { SendRequest } from '#common';

const TIMEOUT_MS = 30_000;

/** Sends a request through Obsidian. Its own function has no time limit, so this adds one. */
export const sendRequest: SendRequest = async ({ method, url, headers }) => {
  let timer = 0;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = window.setTimeout(
      () => reject(new Error('Garmin took too long to answer.')),
      TIMEOUT_MS,
    );
  });

  try {
    const {
      status,
      text,
      arrayBuffer: bytes,
    } = await Promise.race([requestUrl({ method, url, headers, throw: false }), timeout]);

    return { status, text, bytes };
  } finally {
    window.clearTimeout(timer);
  }
};
