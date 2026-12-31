# Wristlog v1 spec

What version 0.1 does. [The 0.2 spec](spec-0.2.md) adds to it, and replaces the parts about cards in notes and about what is worth a look.

Wristlog is a free, open-source Obsidian desktop plugin. It brings a person's own Garmin data into their vault as JSON files they can use anywhere, and shows it in dashboards they can change. Terms are defined in [the glossary](../GLOSSARY.md).

## What it does

### Set up

1. The person creates a Personal API key in Garmin Connect and enters it in Wristlog's settings.
2. They pick a data folder, units, metrics and how far back to go. The default is 90 days.
3. They press **Start import**. Nothing is imported before that. Later syncs run by themselves.

### Choose metrics

Each metric has its own on/off switch.

| Group            | Metrics                                                                                             | At first |
| ---------------- | --------------------------------------------------------------------------------------------------- | -------- |
| Recovery         | Sleep, sleep need, HRV, heart rate, stress, Body Battery, blood oxygen, respiration                 | On       |
| Activity         | Steps, floors, calories, intensity minutes, activities, workouts                                    | On       |
| Fitness and body | VO2 max, heart rate zones, fitness age, weight, hydration                                           | On       |
| Sensitive        | Activity location, food logs, menstrual cycle, original activity files (can contain the full route) | Off      |

- Turning a metric on brings in its past at the next sync, as far back as the person chose.
- Turning a metric off stops importing it. Existing data stays until the person deletes it.

### Sync

- Runs when Obsidian starts, at a set interval while it is open and on command.
- The person chooses the interval: 1, 3, 6, 12 or 24 hours, or off. The default is 6 hours.
- Refreshes the last three days each time, because Garmin's values can change after a day ends.
- Then fills every missing day in the chosen period, newest first. This one rule covers the first import, days when Obsidian was closed, interrupted imports and metrics turned on later.
- The person chooses the period: last 3 days only, 30 days, 90 days, 1 year, 5 years or everything. "Everything" stops after a full year without data. A shorter period never deletes files.
- Details that take one request per day or activity come last, day by day. These are workouts, fitness age, food logs, menstrual cycle and original activity files.
- Saves after every 28 days of data and after every day of details, and shows how far it is. If Obsidian closes, the next sync continues.
- Reads only. Nothing is ever sent back to Garmin except the requests themselves.

### Store data

- `raw/2026/2026-12-29.json` holds what Garmin returned for that day. Two things are left out of activities: names of people with their photo links and comments, and location, unless it is switched on. Names of activities stay, even if they contain a place.
- `raw/activities/2026/` holds the original file of each activity, if that metric is on.
- `daily/2026-12.json` holds the clean daily values for the month.
- A command rebuilds the daily files from the raw files without contacting Garmin. It also removes names of people, photo links and comments that an early test version saved.
- The README documents the file format.

### Show dashboards

One Wristlog tab holds all dashboards. A dashboard is a list of cards, one card per metric.

- **Presets** — a person starts with Overview, Recovery and Activity. They can add dashboards from a preset, which also includes Body, or start empty. A preset is only a starting point: every dashboard can be renamed, changed and deleted.
- **Customize** — cards are dragged to reorder them, dragged in from a list or hidden. The arrow keys and clicks do the same. The list offers only metrics that are on and have data.
- **Today** — today's number, how it compares with the goal or the usual range, and the last 14 days. Metrics that rarely change, such as weight, show the latest value and 90 days.
- **7, 30 and 90 days** — each day, the 7-day average, the change from the same number of days before, and how many days were out of range or reached the goal. Training time, distance and intensity minutes are shown by week, or by day in the 7-day view.
- **Usual range** — Garmin's own range for HRV. For the other recovery metrics, it is where the last 60 days were without the highest and lowest 10%, once 20 days are known.
- **Goals** — Garmin's goals for steps, floors and intensity minutes, and its sleep need. A vigorous minute counts twice, as in Garmin.
- **Worth a look** — lists values out of the usual range in the unwanted direction for at least two days in a row. A day that isn't over is never judged. This describes what is unusual for the person and is not medical advice.
- **What changed** — lists averages that moved by more than half of how much the value usually varies from day to day. For weekly metrics, the limit is 20%.
- The three sports with the most time have their own color. The others are added up.
- A missing value is a gap. Every chart of a period has a table with its numbers.
- Dashboards follow the Obsidian theme, update after each sync, work offline and name Garmin as the data source.
- The person chooses metric or imperial units. The choice changes what the dashboards show. Daily files always use metric units, so switching never rewrites data.

### Show cards in notes

- A `wristlog` code block shows one card in any note, for today or for 7, 30 or 90 days.
- With a date, it shows that day and the days before it, so a daily note keeps its own numbers.
- The command **Insert card** offers the cards whose metric is on.
- A mistake in the block shows what to correct.
- [Widgets in notes](widgets-in-notes.md) describes the options.

### Get help

- **Report a bug** opens a form on GitHub with the versions of Wristlog, Obsidian and the operating system filled in. The person sees everything before sending it. It never includes the key or health data.
- **Contact** opens the contact page of the maintainer's website.
- Both are in the settings and below every dashboard.

### Handle problems

- **Expired or rejected key** — Garmin answers the sign-in with 401, 403 or 404. Syncing pauses, one message appears and dashboards keep working on saved data. Syncing continues when the key is replaced in the settings.
- **Garmin limits requests** — Wristlog keeps what it has and says when it continues: after the time Garmin asks for, or after an hour. This also works when automatic sync is off. In the first real test, Garmin stopped after roughly 100 requests. So older days are asked for in the longest periods Garmin allows, and saved in parts of 28 days. The dashboards of a year need about 40 requests. Workout names and fitness age need one request each and can take longer.
- **One kind of data can't be read** — the rest is imported. Only the days Garmin fails on go without it, and the reason is shown. For older days, Wristlog asks again once a day.
- **Missing values** — shown as gaps, never as zero.

## Security and privacy

- The key is kept in Obsidian's secure storage. It never appears in files, logs or error messages.
- Wristlog contacts only Garmin's Personal API. It has no tracking, ads or server.
- Dependencies are few and checked for known vulnerabilities.
- The README says that health data is stored unencrypted in the vault and may be copied by whatever syncs the vault.
- Before the public release, an agent that didn't write the code reviews all of this. The maintainer gives the final sign-off.

## Not in v1

- Mobile
- Filling Periodic notes
- Exporting to AI or calling AI services
- Resizing cards, building your own charts and sharing dashboards
- Unofficial Garmin login
- Writing anything to Garmin

## Agreed details

- Only one device should sync a vault, because two devices writing the same files can cause conflicts. Obsidian keeps the key on the device where it was entered, so other devices don't sync unless someone enters the key there too. They can still show the dashboards if the data reaches them. New data, changed dashboards and a new day then appear by themselves.
- Changes made in Garmin to activities older than three days don't reach the vault, unless that day is missing something.
- The minimum Obsidian version is 1.13.0. It has secure storage and the current way to build settings pages.

## Unknowns to check first

- Awake HRV is not in the API. Overnight heart rate is, as the average during sleep.
- Activities, weight, hydration, blood oxygen and VO2 max haven't been checked with a real account yet.
- How far back the API goes and how many requests it allows. Garmin doesn't publish the limits.
- Whether Garmin objects to a published plugin where each person uses their own key. Its terms seem to allow it, but Garmin hasn't confirmed that.

## Steps

| Step                     | Result                                                                                                    | Target     |
| ------------------------ | --------------------------------------------------------------------------------------------------------- | ---------- |
| 1. Set up the repository | Tools, rules and checks in place, plugin loads and does nothing yet. See [architecture](architecture.md). | First      |
| 2. Check the API         | List of available values from a real account                                                              |            |
| 3. Import                | Key, metric switches, sync, raw and daily files                                                           |            |
| 4. Missing days          | First import, breaks, later metric changes, expired keys                                                  |            |
| 5. Other metrics         | Workouts, heart rate zones, fitness age, food logs, menstrual cycle, original activity files              |            |
| 6. Public repository     | Steps 3 to 5 working, with tests and a README                                                             | 2027-02-01 |
| 7. Dashboards            | Presets, today, trends, usual ranges, dashboards people can build, cards in notes                         | 2027-02-10 |
| 8. Security review       | Findings fixed and signed off                                                                             | 2027-02-14 |
| 9. First release         | 0.1.0 published and submitted to the Obsidian plugin directory                                            | After 8    |
| 10. Use and feedback     | Two weeks of real use, feedback from the first users, demo recorded                                       | 2027-02-28 |

Automated tests are written with each step and use made-up data. Obsidian decides when the plugin is listed, so the listing may come after the due date.

## v1 is done when

- [ ] A new user can go from install to a first dashboard by following only the README.
- [ ] Every metric can be switched on and off, and the files match those choices.
- [ ] Deleting the daily files and rebuilding them gives the same result.
- [ ] An interrupted import continues without losing or duplicating days.
- [ ] An expired key pauses syncing without losing data.
- [ ] Automated tests pass and the security review is signed off.
- [ ] It has been used daily for two weeks.
- [ ] It is listed in the Obsidian plugin directory.
