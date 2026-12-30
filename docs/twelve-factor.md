# Twelve-factor rules in Wristlog

[Twelve-factor](https://12factor.net) was written for web services. Its maintainers are
[drafting an update](https://github.com/twelve-factor/twelve-factor), but the original twelve are
still the published version. Wristlog runs inside Obsidian on one person's computer, so some factors
apply directly, some need translating and some don't apply.

| Factor               | In Wristlog                                                                                                                                                                  |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Codebase          | One repository. Every release comes from a tag on `main`.                                                                                                                    |
| 2. Dependencies      | Exact versions in `package.json` and the lockfile. Everything that ships is bundled into `main.js`.                                                                          |
| 3. Config            | A plugin has no environment variables on a person's computer. Settings live in Obsidian's plugin data and are checked when loaded. The Garmin key belongs in secure storage. |
| 4. Backing services  | Garmin, the vault and secure storage are passed into modules by `app.ts`, so each can be swapped for a fake.                                                                 |
| 5. Build and release | CI builds each release from its tag and signs it. A published version is never changed.                                                                                      |
| 6. Processes         | Nothing important lives only in memory. Progress is saved, so closing Obsidian loses nothing.                                                                                |
| 7. Port binding      | Doesn't apply. Wristlog opens no ports.                                                                                                                                      |
| 8. Concurrency       | Doesn't apply. One device syncs, one request at a time.                                                                                                                      |
| 9. Disposability     | Everything that must stop is registered with Obsidian, which cleans it up when the plugin is turned off.                                                                     |
| 10. Dev/prod parity  | Tests run the same modules and wiring as the real plugin, with fakes only at the edges.                                                                                      |
| 11. Logs             | No log files. Problems are shown to the person in plain words, without keys or health values.                                                                                |
| 12. Admin tasks      | One-off jobs, such as rebuilding daily files, are Obsidian commands that use the same modules.                                                                               |

These are the rules for the finished plugin. Features that aren't built yet must follow them.
