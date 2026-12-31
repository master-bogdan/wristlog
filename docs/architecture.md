# Architecture

Wristlog is built from small modules. Each has one entry point, imports go one way and lint enforces both.

## Structure

```
src/
  main.ts          plugin entry point, only starts and stops the app
  app/             connects the modules, registers commands and tabs
  modules/
    metrics/       list of metrics, what is on by default and the values they produce
    garmin/        Garmin requests, access tokens, turning raw data into daily values
    storage/       reading and writing raw and daily files
    sync/          sync, filling missing days, schedule, rebuilding daily files
    dashboards/    dashboards tab, widgets in notes, presets, charts, units
    settings/      settings tab, key entry, metric switches
  infra/           Obsidian adapters: files, secure storage, network, notices
  common/          shared types, dates and unit conversion
```

## Who may import what

| Part         | May import                               |
| ------------ | ---------------------------------------- |
| `common`     | Nothing else in the project              |
| `infra`      | `common`                                 |
| `metrics`    | `common`                                 |
| `garmin`     | `metrics`, `common`                      |
| `storage`    | `metrics`, `common`                      |
| `sync`       | `garmin`, `storage`, `metrics`, `common` |
| `dashboards` | `storage`, `metrics`, `common`           |
| `settings`   | `metrics`, `common`                      |
| `app`        | Everything                               |

- **One entry point** — other code imports a module only through its `index.ts`. Files inside a module use relative paths.
- **One direction** — modules never import each other in a circle.
- **Short names** — import with `#common`, `#infra`, `#app` or `#modules/<name>`. These lead only to an `index.ts`.
- **Obsidian stays at the edges** — only `main.ts`, `app`, `infra` and the views in `dashboards` and `settings` import `obsidian`. Everything else is plain TypeScript and can be tested without Obsidian.
- **Adapters are passed in** — `garmin` and `storage` describe what they need, such as "send a request" or "write a file". `app` gives them the Obsidian version, and tests give them a fake one.

The rules live in [`eslint.architecture.js`](../eslint.architecture.js), and [`tests/architecture.test.ts`](../tests/architecture.test.ts) proves that breaking one fails. A change to this table updates both.

## Wiring

```
main.ts      Obsidian loads the plugin
  └─ app.ts  startApp(plugin): builds what each module needs and passes it in
       ├─ settings   loaded and checked first, because the others depend on them
       └─ …          each new module is connected here
```

- `app.ts` is the only place that connects modules to Obsidian and to each other. There are no global objects or hidden imports.
- A module says what it needs with a small type, such as `SettingsStorage`. `app.ts` passes in Obsidian's version, and tests pass in a fake.
- Timers, commands and tabs are registered through `plugin`, so Obsidian removes them when the plugin is turned off.

[Twelve-factor rules in Wristlog](twelve-factor.md) explains the reasons behind this.

## Inside a module

Folders are created only when there is something to put in them.

| Folder          | Holds                                           | Example                      |
| --------------- | ----------------------------------------------- | ---------------------------- |
| `services/`     | Decisions and steps                             | `day-status.service.ts`      |
| `repositories/` | Reading and writing files, no decisions         | `raw-data.repository.ts`     |
| `views/`        | What the person sees, no file or network access | `dashboards.view.ts`         |
| `types/`        | Types                                           | `metric.types.ts`            |
| `constants/`    | Fixed values                                    | `metric-groups.constants.ts` |
| `utils/`        | Small pure functions                            | `calendar-day.utils.ts`      |
| `__tests__/`    | Tests, next to the code they cover              | `fetch-days.service.test.ts` |

## Code rules

**Enforced by lint**

- The import table above, one entry point per module and no circular imports.
- No `any`, also not a hidden one from a missing type, and no type casts. An exception needs a written reason.
- `if` always uses braces, with at most two conditions.
- At most three function parameters. Four or more become one typed object.
- No nested ternaries, no empty `catch` and no unhandled promises.
- No `console`, so keys and health data can't end up in the logs.
- No direct network calls such as `fetch`. All requests go through `infra`.
- Obsidian's own plugin rules, which its review also checks.

**Checked in review**

- Search for an existing helper before writing a new one.
- No function that only forwards one call. Shared code is extracted at the third copy.
- Garmin's responses are checked before use, since their format can change.
- Every bug fix comes with a test.

## Packages that ship in the plugin

Each is added when the first feature needs it. A new one needs a good reason, because it adds size and security risk.

| Need                        | Package       | Why                                                                      |
| --------------------------- | ------------- | ------------------------------------------------------------------------ |
| Charts                      | Chart.js      | Tooltips and stacked bars built in, about 170 KB                         |
| Dashboard UI                | Preact        | Works like React in 12 KB                                                |
| Checking Garmin's responses | Zod Mini      | 15 KB. Lint blocks the full Zod package, which adds over 400 KB.         |
| Dates                       | None at first | Day.js if calendar days turn out to need more than a few small functions |

Obsidian provides network access, files and secure storage.

## Development tools

| Purpose                 | Tool                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| Language                | TypeScript 6.0, strictest settings. The linter doesn't support 7 yet.                       |
| Runtime for development | Node 24                                                                                     |
| Lint                    | ESLint 10 with `typescript-eslint`, `eslint-plugin-obsidianmd` and `eslint-plugin-import-x` |
| Format                  | Prettier                                                                                    |
| Tests                   | Vitest, with happy-dom for views                                                            |
| Tests in real Obsidian  | By hand. The packages for it had known vulnerabilities when we checked.                     |
| Build                   | esbuild, as in Obsidian's official template                                                 |
| Unused code             | Knip                                                                                        |

The `obsidian` package is pinned to the minimum supported version, so using a newer feature by accident fails the type check.

## Checks

- **Before each commit** — lint, format, types and tests, as in `npm run check`. `npm run format` fixes the format.
- **On every pull request** — lint, format, types, tests, build, unused code, commit messages and known vulnerabilities in dependencies.
- **On a version tag** — build, sign and attach the plugin files to a draft GitHub release.
- `npm run check` runs the pull request checks locally, except commit messages and vulnerabilities.

## Commits and branches

- Commit messages are `type: subject`, for example `feat: fill missing days`. Types are `feat`, `fix`, `docs`, `refactor`, `test`, `build`, `ci` and `chore`.
- `main` is always releasable. Work happens on short branches merged through pull requests.
- Commits carry no AI co-author.
