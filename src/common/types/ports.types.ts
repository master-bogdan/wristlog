type HttpRequest = { method: 'GET' | 'POST'; url: string; headers: Record<string, string> };
type HttpResponse = { status: number; text: string };
export type SendRequest = (request: HttpRequest) => Promise<HttpResponse>;

/** Text files in the vault. Paths use "/" and start at the vault root. */
export type FileStore = {
  read: (path: string) => Promise<string | null>;
  write: (path: string, content: string) => Promise<void>;
  /** Files anywhere below a folder. Empty when the folder doesn't exist. */
  list: (folder: string) => Promise<string[]>;
};
