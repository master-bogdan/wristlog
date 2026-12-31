/** An error whose message is written for the person. */
export class ReadableError extends Error {}

/**
 * Other errors can hold a path with the person's name, and people copy messages into public
 * issues. So only the kind of error is shown, which is still enough to look for the cause.
 */
export const messageFor = (error: unknown): string => {
  if (error instanceof ReadableError) {
    return error.message;
  }

  const code = error instanceof Error && 'code' in error ? error.code : null;
  const kind = error instanceof Error ? error.name : 'unknown';

  return `Something unexpected went wrong (${typeof code === 'string' ? code : kind}).`;
};
