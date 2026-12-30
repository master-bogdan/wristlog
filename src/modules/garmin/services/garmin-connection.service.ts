import type { SendRequest } from '#common';

const BASE_URL = 'https://personal.connectapi.garmin.com';
const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token';

export class GarminKeyError extends Error {
  constructor() {
    super('Garmin did not accept your key. It may have expired.');
  }
}

export class GarminLimitError extends Error {
  constructor() {
    super('Garmin is limiting requests. Wristlog continues in about an hour.');
  }
}

/** Garmin answered with an error. */
export class GarminStatusError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Garmin answered with an error (HTTP ${status}).`);
    this.status = status;
  }
}

/** Nothing came back: no connection, or no answer in time. */
export class GarminSilenceError extends Error {
  constructor(options?: ErrorOptions) {
    super('Garmin did not answer. Check your internet connection.', options);
  }
}

const assertSuccess = (status: number): void => {
  if (status === 429) {
    throw new GarminLimitError();
  }

  if (status < 200 || status >= 300) {
    throw new GarminStatusError(status);
  }
};

/** Reads a path from Garmin. Null means Garmin has no data for it. */
export type ReadGarmin = (path: string) => Promise<unknown>;

/** Exchanges the key for a token that lives only in memory, for this one sync. */
export const connectToGarmin = async (request: SendRequest, key: string): Promise<ReadGarmin> => {
  const send: SendRequest = async (details) => {
    try {
      return await request(details);
    } catch (cause) {
      throw new GarminSilenceError({ cause });
    }
  };

  const login = await send({
    method: 'POST',
    url: `${BASE_URL}${TOKEN_PATH}`,
    headers: { Authorization: `ApiKey ${key}` },
  });

  if (login.status === 401 || login.status === 403) {
    throw new GarminKeyError();
  }

  const read = async (path: string, token: string): Promise<unknown> => {
    const { status, text } = await send({
      method: 'GET',
      url: `${BASE_URL}${path}`,
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    });

    if (status === 404) {
      return null;
    }

    assertSuccess(status);

    return text === '' ? null : JSON.parse(text);
  };

  assertSuccess(login.status);
  const token = login.text.trim();

  return (path) => read(path, token);
};
