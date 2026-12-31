# Widgets in notes

A widget shows your Garmin data inside any note. It needs no template and no special note.

## Insert one

1. Put the cursor where the widget should be.
2. Run the command **Insert widget**.
3. Choose a widget on the left, set it up on the right, and press **Insert**.

To change it later, press the pencil on the widget. To remove it, delete its code block.

| Widget            | Shows                                                                                                          |
| ----------------- | -------------------------------------------------------------------------------------------------------------- |
| **Your own card** | The values you pick, one or several. With one value, it has a whole chart.                                     |
| **Workouts**      | What you did, with time, distance and heart rate, and the totals of each sport                                 |
| **Worth a look**  | What is unusual for you: outside your usual range two days in a row, or the highest or lowest value in 60 days |
| **What changed**  | Averages that moved, compared with the same number of days before                                              |
| **A card**        | Any card from the dashboards                                                                                   |

## Dynamic or static

- **Dynamic** moves with time. "Last 7 days" shows other days tomorrow.
- **Static** always shows the same days and has a pin with their dates. Use the arrows to choose earlier days.

A static widget keeps its days, not a copy of the numbers. So the numbers of a day that isn't over can still change.

A week starts on Monday. A week, month or year that isn't over shows the days so far, such as "4 of 7 days".

## The code block

A widget is a small code block in your note. You can also write it yourself:

````markdown
```wristlog
widget: own card
title: Am I ready to train?
values: Sleep score, Overnight HRV, Running distance
period: 7 days
```
````

| Option   | Values                                                                      | Without it              |
| -------- | --------------------------------------------------------------------------- | ----------------------- |
| `card`   | The name of a card, such as `Sleep` or `Steps`                              | Needed without `widget` |
| `widget` | `own card`, `workouts`, `worth a look` or `what changed`                    | A card                  |
| `values` | For your own card: the names of values, with commas between them            | Needed for `own card`   |
| `title`  | For your own card with several values                                       | `My card`               |
| `charts` | For your own card: `off` leaves out the small charts                        | Charts are shown        |
| `sport`  | For workouts: one sport, such as `Running`                                  | All sports              |
| `period` | `today`, `7 days`, `30 days`, `90 days`, `week`, `month` or `year`          | See below               |
| `date`   | Makes the widget static. A day in the period, or its last day, `2026-12-31` | Dynamic                 |

Without a period, workouts show 7 days, what changed shows 30 days, and the others show today. Worth a look is always about one day.

A mistake in the block shows what to correct, with all names you can use.

## In a template

A template can fill in the date, so that every new note gets a static widget. For notes named like `2026-12-31`:

- **Daily notes and Templates**, which come with Obsidian: `date: {{title}}`
- **Templater**: `date: <% tp.file.title %>`

## Good to know

- Widgets update after each sync. They read only saved files and never contact Garmin.
- The numbers aren't written into the note. Without Wristlog, for example on a phone, the note shows the code block instead.
- A metric has to be on in the settings.
