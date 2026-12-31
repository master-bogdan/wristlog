# Wristlog

Import your Garmin data into your Obsidian vault.

> [!NOTE]
> Wristlog is in early development and can't be installed yet. The [v1 spec](docs/spec.md) describes
> what is planned.

## What it will do

- Read your own data through Garmin's official Personal API, with a key you create
- Let you choose which metrics to import and how far back to go
- Save everything as JSON files in your vault, ready for scripts, templates and AI
- Show today, trends and what is unusual for you in dashboards you can build yourself, also offline
- Show single cards in your notes

Wristlog only reads from Garmin. It never changes your Garmin data, and it has no tracking and no
server. See [SECURITY.md](SECURITY.md).

## Help

[Report a bug](https://github.com/master-bogdan/wristlog/issues/new?template=bug.yml) or
[contact me](https://master-bogdan.github.io/contacts/). Issues are public, so leave out your Garmin key and
your health data.

## Documentation

- [v1 spec](docs/spec.md)
- [Data format](docs/data-format.md)
- [Cards in notes](docs/cards-in-notes.md)
- [Architecture](docs/architecture.md)
- [Decision records](docs/adr)
- [Glossary](GLOSSARY.md)
- [Contributing](CONTRIBUTING.md)

## License

[MIT](LICENSE)

Wristlog is an independent project. It is not affiliated with or endorsed by Garmin. Garmin and
Garmin Connect are trademarks of Garmin Ltd. or its subsidiaries.
