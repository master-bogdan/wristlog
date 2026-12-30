import { Plugin } from 'obsidian';

import { startApp } from '#app';

/** @public Obsidian loads this class. */
export default class WristlogPlugin extends Plugin {
  override async onload(): Promise<void> {
    await startApp(this);
  }
}
