# Wristlog

An Obsidian desktop plugin that imports a person's own Garmin data into their vault as JSON.

## Before you change code

- [docs/architecture.md](docs/architecture.md): modules, who may import what, and code rules
- [docs/twelve-factor.md](docs/twelve-factor.md): how config, dependencies and shutdown work here
- [GLOSSARY.md](GLOSSARY.md): use these words in names, settings and docs
- [docs/spec.md](docs/spec.md): what v1 does and doesn't do
- [docs/spec-0.2.md](docs/spec-0.2.md): what 0.2 adds
- [docs/adr/](docs/adr): decisions already made. Don't reopen one without asking.

## Rules

- Search for existing code before writing new code. Change only what the task needs.
- Never put a Garmin key, token or real health value in code, tests, logs, commits or replies.
- Ask before adding a package that ships in the plugin, or a new network address.
- To change an import rule, update `eslint.architecture.js`, its test and `docs/architecture.md`
  together. Don't switch the rule off.
- Run `npm run check` before you say a change is done.
- Commits are `type: subject`, with no AI co-author.
