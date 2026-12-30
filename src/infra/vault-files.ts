import { type DataAdapter, normalizePath } from 'obsidian';

import type { FileStore } from '#common';

export const createVaultFiles = (adapter: DataAdapter): FileStore => {
  const makeFolder = async (folder: string): Promise<void> => {
    if (folder !== '' && !(await adapter.exists(folder))) {
      await makeFolder(folder.slice(0, Math.max(folder.lastIndexOf('/'), 0)));
      await adapter.mkdir(folder);
    }
  };

  const list = async (folder: string): Promise<string[]> => {
    if (!(await adapter.exists(folder))) {
      return [];
    }

    const { files, folders } = await adapter.list(folder);
    const nested = await Promise.all(folders.map(list));

    return [...files, ...nested.flat()];
  };

  return {
    read: async (path) => {
      const file = normalizePath(path);

      return (await adapter.exists(file)) ? adapter.read(file) : null;
    },
    write: async (path, content) => {
      const file = normalizePath(path);
      await makeFolder(file.slice(0, Math.max(file.lastIndexOf('/'), 0)));
      await (typeof content === 'string'
        ? adapter.write(file, content)
        : adapter.writeBinary(file, content));
    },
    exists: (path) => adapter.exists(normalizePath(path)),
    list: (folder) => list(normalizePath(folder)),
  };
};
