# Store data as JSON, with raw files as the master copy

Wristlog stores Garmin data in the vault as JSON in two layers. Raw files hold what Garmin returned, with one file per day and, for detailed activity data, one per activity. Clean daily values are built from them, with one file per month. We chose JSON because it keeps Garmin's format as it is, and because AI, scripts and Obsidian templates can all read it without extra tools.

## Considered Options

- **SQLite** — faster for queries over many years, but it is one growing file that AI can't read directly. Any change means syncing the whole file again, and Obsidian Sync's Standard plan stops at 5 MB per file. It can be added later as an index built from the raw files.
- **CSV** — compact for daily values, but it can't hold nested data such as sleep stages or workouts.
- **Markdown notes with properties** — works with Obsidian search and Bases, but suits raw data poorly and adds a note per day to the vault.

## Consequences

- Two things are removed from the activities in raw data. Location can show where someone lives, so it is kept only when the person switches it on. Names of people, photo links and comments identify the person and others, and nothing in Wristlog uses them, so they are never kept.
- Names of activities are kept, although they can contain a place. The data is for personal use, and the names are how people recognize their activities.
- Daily values can be rebuilt after a bug fix or a new metric without asking Garmin again.
- Obsidian Bases and simple Dataview queries can't read the data. DataviewJS can.
- Obsidian Sync skips JSON unless "Sync all other types" is turned on.
- Some Garmin responses hold several metrics at once, so a raw file can contain a value for a metric that is switched off.
- Raw data takes space. A similar plugin estimates about 50 MB a year.
