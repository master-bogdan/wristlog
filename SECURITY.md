# Security

## Report a problem

Please don't open a public issue. Use **Report a vulnerability** on this repository's
[Security tab](https://github.com/master-bogdan/wristlog/security), and never include your Garmin
key or health data.

Only the latest release gets security fixes.

## What Wristlog promises

- **Your key** stays in Obsidian's secure storage on your device. It never appears in files, logs or
  error messages.
- **Obsidian's secure storage** uses the protection of your system. Some Linux systems have none, and
  then the key isn't encrypted. Other plugins you turn on can read the storage too, so turn on only
  plugins you trust.
- **Network** requests go only to Garmin's Personal API. There is no tracking and no server.
- **Your health data** is stored as unencrypted files in your vault. Anything that syncs or backs up
  the vault copies it too.
- **Packages** that ship in the plugin are kept to a few and checked for known vulnerabilities.

## How the repository is protected

- Every pull request runs lint, type checks, tests, CodeQL and a dependency check.
- GitHub Actions are pinned to exact commits and get only the permissions they need.
- Package install scripts are blocked, and new package versions wait three days before use.
- Release files carry a build attestation. To check one, run
  `gh attestation verify main.js --repo master-bogdan/wristlog`.
