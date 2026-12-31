# Wristlog

Import your own Garmin data into your Obsidian vault, and see it in dashboards and notes.

![A dashboard for today with cards for sleep, heart rate, stress, steps and training](docs/images/today.png)

_All pictures show made-up data._

- **Your data, your files.** Everything is saved as JSON in your vault, ready for scripts, templates and AI.
- **Your own key.** Wristlog uses Garmin's official Personal API. It never asks for your Garmin password.
- **Read only.** Nothing is ever changed in your Garmin account.
- **Works offline.** Dashboards read only the saved files.

## What you can do

**See trends and what is unusual for you.** Look at today, 7, 30 or 90 days. Each value is compared with your goal or your own usual range.

![Sleep, heart rate variability, resting heart rate and stress over 30 days](docs/images/trends.png)

**Build your own dashboards.** Start from Overview, Recovery, Activity or Body, or start empty. Drag, add and hide cards.

![A steps card being dragged to another place on a dashboard](docs/images/customize.png)

**Put widgets in any note.** Show a card with the values you pick, your workouts, or what is unusual right now. A widget can move with time or always show the same days.

![A training plan with a card of four chosen values and a list of workouts between the text](docs/images/note.png)

Run the command **Insert widget** and see it before you insert it. More in [Widgets in notes](docs/widgets-in-notes.md).

![The window with all widgets on the left, and the chosen one with its options on the right](docs/images/insert-widget.png)

## Before you start

- Obsidian 1.13 or newer on a computer. Phones and tablets aren't supported.
- A Garmin account with data from your watch.

## Install

1. In Obsidian, open **Settings → Community plugins** and turn community plugins on if they are off.
2. Select **Browse** and search for **Wristlog**.
3. Select **Install**, then **Enable**.

<details>
<summary>Install by hand</summary>

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/master-bogdan/wristlog/releases/latest).
2. Put them in the folder `.obsidian/plugins/wristlog` of your vault.
3. Restart Obsidian and turn on **Wristlog** in **Settings → Community plugins**.

</details>

## Set up

1. Create a [Personal API key in Garmin Connect](https://connect.garmin.com/app/settings/personalApiToken) and copy it.
2. Open **Settings → Wristlog** and add it under **Garmin key**. Obsidian also asks for an ID. That is only a name to find the key again, such as `garmin-key`.
3. Choose the metrics you want and how far back to go. The default is 90 days.
4. Press **Start import**. A message shows how far it is.
5. Press the watch icon on the left to open the dashboards.

After that, Wristlog looks for new data when Obsidian starts and every 6 hours. You can change this, or press **Sync now**.

## What it imports

Each metric has its own switch.

| Group                   | Metrics                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------ |
| Recovery                | Sleep, sleep need, heart rate variability, heart rate, stress, Body Battery, blood oxygen, respiration |
| Activity                | Steps, floors, calories, intensity minutes, activities, workouts                                       |
| Fitness and body        | VO2 max, heart rate zones, fitness age, weight, hydration                                              |
| Sensitive, off at first | Activity location, food logs, menstrual cycle, original activity files                                 |

Food logs and menstrual cycle haven't been tested with a real account yet. Please [report a bug](https://github.com/master-bogdan/wristlog/issues/new?template=bug.yml) if something is missing.

## Use your data elsewhere

```text
Wristlog/
├── daily/2026-12.json          clean values, one file per month
└── raw/2026/2026-12-31.json    what Garmin returned, one file per day
```

Read the daily files in scripts, templates or with AI. [Data format](docs/data-format.md) lists every value.

## Privacy

- **Network:** Wristlog contacts only Garmin's Personal API at `personal.connectapi.garmin.com`, to read your data. There is no tracking, no ads and no server of ours.
- **Your key** is kept in Obsidian's secure storage on your device. It isn't saved in your vault. Other plugins you turn on can read that storage, so turn on only plugins you trust.
- **Your health data isn't encrypted.** It is saved as normal files in your vault. Whatever syncs or backs up the vault copies it too.
- **Activity location** is removed before saving, unless you turn it on. Names of activities are always saved and can contain a place, such as your town. Original activity files can contain your full route.
- **People:** names, photo links and comments that Garmin adds to your activities are never saved.

More in [SECURITY.md](SECURITY.md).

## Good to know

- **Use the key on one device only.** Two devices writing the same files can cause conflicts. Your other computers show the same dashboards if your vault is synced.
- **Garmin limits requests.** A long import can pause. Wristlog keeps what it has and continues by itself.
- **Keys expire** after a year at most. Wristlog tells you when it needs a new one.
- **This is not medical advice.** "Unusual" means different from your own last weeks, nothing more.

## Help

[Report a bug](https://github.com/master-bogdan/wristlog/issues/new?template=bug.yml), [share an idea](https://github.com/master-bogdan/wristlog/issues/new?template=idea.yml) or [contact me](https://master-bogdan.github.io/contacts/). This is the first version, so tell me what is missing or confusing. Issues are public, so leave out your Garmin key and your health data.

## Documentation

- [Data format](docs/data-format.md)
- [Widgets in notes](docs/widgets-in-notes.md)
- [v1 spec](docs/spec.md)
- [Architecture](docs/architecture.md) and [decision records](docs/adr)
- [Glossary](GLOSSARY.md)
- [Contributing](CONTRIBUTING.md)

## License

[MIT](LICENSE)

Wristlog is an independent project. It is not affiliated with or endorsed by Garmin or Obsidian. Garmin, Garmin Connect and Body Battery are trademarks of Garmin Ltd. or its subsidiaries.
