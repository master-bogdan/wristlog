# Cards in notes

Any card from the dashboards can be shown in a note. Run the command **Insert card** and choose one, or write a code block:

````markdown
```wristlog
card: Resting heart rate
period: 30 days
```
````

| Option   | Values                                                               | Without it          |
| -------- | -------------------------------------------------------------------- | ------------------- |
| `card`   | The name of a card, such as `Sleep` or `Steps`                       | A list of all names |
| `period` | `today`, `7 days`, `30 days` or `90 days`                            | `today`             |
| `date`   | The last day to show, such as `2026-12-31`. It can be any saved day. | Today               |

## In a daily note

Without a date, a card always shows today, also in an old note. To keep the day of the note, let your template fill in the date. For notes named like `2026-12-31`:

- **Daily notes and Templates**, which come with Obsidian: `date: {{title}}`
- **Templater**: `date: <% tp.file.title %>`

A card with a date shows that day's final numbers and compares them with the 60 days before it.

## Good to know

- Cards update after each sync. They read only saved files and never contact Garmin.
- The numbers aren't written into the note. Without Wristlog, for example on a phone, the note shows the code block instead.
- A metric has to be on in the settings.
