type HttpRequest = { method: 'GET' | 'POST'; url: string; headers: Record<string, string> };
type HttpResponse = {
  status: number;
  headers: Record<string, string>;
  text: string;
  bytes: ArrayBuffer;
};
export type SendRequest = (request: HttpRequest) => Promise<HttpResponse>;

/** Files in the vault. Paths use "/" and start at the vault root. */
export type FileStore = {
  read: (path: string) => Promise<string | null>;
  write: (path: string, content: string | ArrayBuffer) => Promise<void>;
  exists: (path: string) => Promise<boolean>;
  /** Files anywhere below a folder. Empty when the folder doesn't exist. */
  list: (folder: string) => Promise<string[]>;
};
