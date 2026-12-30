# Contributing

## Set up

You need Node 24 with npm 11.10 or newer.

```bash
npm ci
npm run setup   # installs the Git hooks
npm run check   # lint, format, types, tests, unused code and build
```

`npm run dev` rebuilds `main.js` whenever a file changes. To try the plugin, put this folder in
`.obsidian/plugins/wristlog` of a test vault, not the one with your real notes.

## Make a change

1. Read [the architecture](docs/architecture.md) before adding a file or an import.
2. Work on a branch and open a pull request.
3. Write commit messages as `type: subject`, for example `feat: add history import`.
4. Add a test for every bug fix.

**Never commit a Garmin key or real health data.** Tests use made-up data. Keep anything real in
`.local/`, which Git ignores.

## Release

1. On a branch, run `npm run release -- patch` (or `minor`, `major`) and merge the pull request.
2. On `main`, create a tag equal to the new version, without a `v`, and push it.
3. GitHub builds a draft release. Check it, then publish it.
