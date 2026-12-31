import { $ZodError } from 'zod/v4/core';

import { ReadableError, type SendRequest } from '#common';

const BASE_URL = 'https://personal.connectapi.garmin.com';
/** The first two bytes of every zip. */
const ZIP_START = 'PK';
const MAX_WAIT_SECONDS = 24 * 60 * 60;
const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token';

export class GarminKeyError extends ReadableError {
  constructor() {
    super(
      'Garmin did not accept your personal API key. It may be wrong or expired. Check or replace it in Settings → Wristlog → Garmin key.',
    );
  }
}

export class GarminLimitError extends ReadableError {
  /** How long Garmin asks to wait, if it says so. */
  readonly waitMs: number | null;

  constructor(waitMs: number | null = null) {
    super('Garmin is limiting requests.');
    this.waitMs = waitMs;
  }
}

/** Garmin answered with an error. */
export class GarminStatusError extends ReadableError {
  readonly status: number;

  constructor(status: number) {
    super(`Garmin answered with an error (HTTP ${status}).`);
    this.status = status;
  }
}

/** Garmin's answer has another shape than expected. The detail must not quote the answer. */
export class GarminFormatError extends Error {}

/** Nothing came back: no connection, or no answer in time. */
export class GarminSilenceError extends ReadableError {
  constructor(options?: ErrorOptions) {
    super('Garmin did not answer. Check your internet connection.', options);
  }
}

type Answer = Awaited<ReturnType<SendRequest>>;

const assertSuccess = ({ status, headers }: Answer): void => {
  if (status === 429) {
    const name = Object.keys(headers).find((header) => header.toLowerCase() === 'retry-after');
    const seconds = Number(name ? headers[name] : undefined);

    throw new GarminLimitError(seconds > 0 ? Math.min(seconds, MAX_WAIT_SECONDS) * 1000 : null);
  }

  if (status < 200 || status >= 300) {
    throw new GarminStatusError(status);
  }
};

/** True when more requests make no sense: the key is refused, or Garmin wants a break. */
export const stopsSync = (error: unknown): boolean =>
  error instanceof GarminLimitError || error instanceof GarminKeyError;

/** Says why something could not be read, without quoting Garmin's answer: it can hold health data. */
export const reasonFor = (error: unknown): string => {
  if (error instanceof GarminStatusError) {
    return `HTTP ${error.status}`;
  }

  if (error instanceof GarminSilenceError) {
    return 'no answer';
  }

  if (error instanceof GarminFormatError) {
    return `unexpected answer: ${error.message}`;
  }

  if (error instanceof $ZodError) {
    const [issue] = error.issues;
    const field = issue?.path.filter((part) => typeof part === 'string').join('.');

    return `unexpected answer: ${field || 'top level'} ${issue?.code}`;
  }

  return error instanceof SyntaxError ? 'unexpected answer: not JSON' : 'unexpected answer';
};

/** Reads a path from Garmin. Null means Garmin has no data for it. */
export type ReadGarmin = (path: string) => Promise<unknown>;

export type GarminConnection = {
  read: ReadGarmin;
  /** The file the watch recorded, as a zip. Null when there is none. */
  downloadActivity: (activityId: number) => Promise<ArrayBuffer | null>;
};

/** Exchanges the key for a token that lives only in memory, for this one sync. */
export const connectToGarmin = async (
  request: SendRequest,
  key: string,
): Promise<GarminConnection> => {
  const send: SendRequest = async (details) => {
    try {
      return await request(details);
    } catch (cause) {
      throw new GarminSilenceError({ cause });
    }
  };

  const login = async (): Promise<string> => {
    const answer = await send({
      method: 'POST',
      url: `${BASE_URL}${TOKEN_PATH}`,
      headers: { Authorization: `ApiKey ${key}` },
    });

    // Garmin has been seen to answer 404 here when a key has expired.
    if ([401, 403, 404].includes(answer.status)) {
      throw new GarminKeyError();
    }

    assertSuccess(answer);

    return answer.text.trim();
  };

  let token = await login();
  let hasNewToken = false;

  const get = async (path: string, accept: string): Promise<Answer> => {
    const ask = (): Promise<Answer> =>
      send({
        method: 'GET',
        url: `${BASE_URL}${path}`,
        headers: { Accept: accept, Authorization: `Bearer ${token}` },
      });
    let response = await ask();

    // A token can expire during a long sync. If the key is the problem, this login says so.
    if (response.status === 401 && !hasNewToken) {
      token = await login();
      hasNewToken = true;
      response = await ask();
    }

    if (response.status !== 404) {
      assertSuccess(response);
    }

    return response;
  };

  return {
    read: async (path) => {
      const { status, text } = await get(path, 'application/json');

      const answer: unknown = status === 404 || text === '' ? null : JSON.parse(text);

      return answer;
    },
    downloadActivity: async (activityId) => {
      const { status, bytes } = await get(`/download-service/files/activity/${activityId}`, '*/*');

      if (status === 404 || bytes.byteLength === 0) {
        return null;
      }

      // An error page would be kept for good, because each file is downloaded only once.
      if (new TextDecoder().decode(bytes.slice(0, 2)) !== ZIP_START) {
        throw new GarminFormatError('no zip');
      }

      return bytes;
    },
  };
};
