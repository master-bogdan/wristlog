# Wristlog 0.2 spec

What 0.2.0 adds to the [v1 spec](spec.md). Everything there stays, unless this page says otherwise.

**In one sentence:** a person can insert widgets into any note, whatever the note is about.

## Widgets

A widget is anything a person can insert into a note. It knows nothing about the note: it needs no template and no special name.

| Widget                        | Shows                                                                                                             |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| A card                        | One of the cards from the dashboards, as in v1                                                                    |
| Your own card                 | One or several of about 50 values that the person picks, also the count, time and distance of each sport          |
| Workouts                      | The activities of a period with time, distance and average heart rate, and the count, time and distance per sport |
| Worth a look and What changed | What the dashboards point out, for every metric that is on. If there is nothing, the widget says so               |

- **Your own card** with one value looks like a card, with a chart. With several, each value has its number, its change and, if wanted, a small chart. Values such as sleep score are averages. Values such as distance are totals.
- **Workouts** can show all sports or one.

## Insert a widget

**Insert card** becomes **Insert widget** and keeps its shortcut. It opens one window: all widgets with their current numbers on the left, the real widget on the right, its options below.

- **Period** — a day, the last 7, 30 or 90 days, a week from Monday, a month or a year. A week, month or year that isn't over shows the days so far and how many there are, such as "4 of 7 days". What changed has no single day.
- **Dynamic** — the widget moves with time, such as "last 7 days".
- **Static** — the widget always shows the same days and has a pin with their dates. It keeps the days and not a copy of the numbers, so a day that isn't over can still change.
- **Edit** — a pencil on every widget opens the same window again.

The note holds a `wristlog` code block. A static widget has a `date` in it, and a dynamic one doesn't. Blocks from v1 keep working and get the pencil too.

Two periods are compared only when at least half of both is known, and at least three days. So the first days of a week show their numbers without a comparison.

The pencil changes a note only if nothing up to the end of the widget has changed since the window was opened. In callouts and lists, the code block has to be edited by hand, and Wristlog says so.

Dashboards keep their own periods.

## Worth a look

The rules change on dashboards and in widgets. A value is pointed out when it is outside the usual range:

- for at least two days in a row, or
- on the first day, if it is the highest or lowest of the last 60 days.

Time asleep and the sleep score are checked too. Good surprises are shown as well, after the unwanted ones and in a neutral color. All of them are listed, without a limit.

## Import

- A sign-in that Garmin answers with 404 counts as an expired key.
- Older days are asked for in the longest periods Garmin allows. They are still saved in parts of 28 days, so a pause costs little. If Garmin refuses a long period or sends nothing for it, a short one is asked for. Weight stays at 28 days until a longer period is tried with real data.

## Not in 0.2

- A whole dashboard inside a note
- Writing numbers into notes without being asked, and anything made only for daily or weekly notes
- Phones, card sizes and building your own charts

## Steps

| Step                | Result                                                           |
| ------------------- | ---------------------------------------------------------------- |
| 1. Fixes            | Expired key, faster import                                       |
| 2. Periods          | Weeks, months and years, Worth a look and What changed in notes  |
| 3. New widgets      | Your own card, Workouts, new rules for Worth a look              |
| 4. Insert widget    | The window, dynamic and static, the pencil                       |
| 5. Docs and testing | README with pictures of made-up data, a test round after release |

## 0.2.0 is done when

- [ ] Every widget works in any note, and v1 blocks still work.
- [ ] A static widget shows the same days a week later, and a dynamic one has moved.
- [ ] A new import fills the dashboards of a year before Garmin asks for a break.
- [ ] An expired key leads to one clear message.
- [ ] Automated tests pass. The test round on real devices follows after the release, and 0.2.1 fixes what it finds.
