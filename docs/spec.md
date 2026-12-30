# Wristlog v1 spec

Wristlog is a free, open-source Obsidian desktop plugin. It brings a person's own Garmin data into their vault as JSON files they can use anywhere, and shows it in two dashboards. Terms are defined in [the glossary](../GLOSSARY.md).

## What it does

### Set up

1. The person creates a Personal API key in Garmin Connect and enters it in Wristlog's settings.
2. They pick a data folder, units, metrics and how far back to import. The default is 90 days.
3. The history import runs slowly in the background, shows progress and resumes if interrupted.

### Choose metrics

Each metric has its own on/off switch.

| Group            | Metrics                                                                                         | At first |
| ---------------- | ----------------------------------------------------------------------------------------------- | -------- |
| Recovery         | Sleep, HRV, heart rate, stress, Body Battery, blood oxygen                                      | On       |
| Activity         | Steps, activities, workouts                                                                     | On       |
| Fitness and body | VO2 max, heart rate zones, fitness age, weight, hydration                                       | On       |
| Sensitive        | Activity location, food logs, menstrual cycle, original activity files (can contain GPS tracks) | Off      |

- Turning a metric on offers a history import for it.
- Turning a metric off stops importing it. Existing data stays until the person deletes it.

### Sync

- Runs when Obsidian starts, at a set interval while it is open and on command.
- The person chooses the interval: 1, 3, 6, 12 or 24 hours, or off. The default is 6 hours.
- Refreshes the last three days each time, because Garmin's values can change after a day ends.
- Reads only. Nothing is ever sent back to Garmin except the requests themselves.

### Store data

- `raw/2026/2026-12-29.json` holds everything Garmin returned for that day. Only activity location is left out, unless it is switched on.
- `raw/activities/2026/` will hold one file per activity once workouts and original activity files are added.
- `daily/2026-12.json` holds the clean daily values for the month.
- A command rebuilds the daily files from the raw files without contacting Garmin.
- The README documents the file format.

### Show dashboards

- **Recovery** — sleep, HRV, resting heart rate, stress and Body Battery.
- **Activity** — steps, plus weekly time and distance per sport.
- Each opens in its own Obsidian tab with 7, 30 and 90-day views and shows only metrics that are on.
- Both work offline and name Garmin as the data source.
- The person chooses metric or imperial units. The choice changes what the dashboards show. Daily files always use metric units, so switching never rewrites data.

### Handle problems

- **Expired or rejected key** — syncing pauses, one message appears and dashboards keep working on saved data. Syncing continues when the key is replaced in the settings.
- **Garmin limits requests** — Wristlog waits and tries again later.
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
- Charts embedded in notes
- Unofficial Garmin login
- Writing anything to Garmin

## Agreed details

- Only one device should sync a vault, because two devices writing the same files can cause conflicts. Obsidian keeps the key on the device where it was entered, so other devices don't sync unless someone enters the key there too. They can still show the dashboards if the data reaches them.
- Changes made in Garmin to activities older than three days appear only after a new history import.
- The minimum Obsidian version is 1.13.0. It has secure storage and the current way to build settings pages.

## Unknowns to check first

- Awake HRV is not in the API. Overnight heart rate is, as the average during sleep.
- How far back the API goes and how many requests it allows. Garmin doesn't publish the limits.
- Whether Garmin objects to a published plugin where each person uses their own key. Its terms seem to allow it, but Garmin hasn't confirmed that.

## Steps

| Step                     | Result                                                                                                    | Target     |
| ------------------------ | --------------------------------------------------------------------------------------------------------- | ---------- |
| 1. Set up the repository | Tools, rules and checks in place, plugin loads and does nothing yet. See [architecture](architecture.md). | First      |
| 2. Check the API         | List of available values from a real account                                                              |            |
| 3. Import                | Key, metric switches, sync, raw and daily files                                                           |            |
| 4. History               | History import, later metric changes, expired keys                                                        |            |
| 5. Public repository     | Steps 3 and 4 working, with tests and a README                                                            | 2027-02-01 |
| 6. Dashboards            | Recovery, then Activity                                                                                   | 2027-02-10 |
| 7. Security review       | Findings fixed and signed off                                                                             | 2027-02-14 |
| 8. Daily use             | Two weeks of real use, demo recorded                                                                      | 2027-02-28 |
| 9. Release               | Submitted to the Obsidian plugin directory                                                                | 2027-02-28 |

Automated tests are written with each step and use made-up data. Obsidian decides when the plugin is listed, so the listing may come after the due date.

## v1 is done when

- [ ] A new user can go from install to a first dashboard by following only the README.
- [ ] Every metric can be switched on and off, and the files match those choices.
- [ ] Deleting the daily files and rebuilding them gives the same result.
- [ ] An interrupted history import resumes without losing or duplicating days.
- [ ] An expired key pauses syncing without losing data.
- [ ] Automated tests pass and the security review is signed off.
- [ ] It has been used daily for two weeks.
- [ ] It is listed in the Obsidian plugin directory.
