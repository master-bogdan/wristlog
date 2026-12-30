# Use only Garmin's official Personal API

Wristlog reads Garmin data only through Garmin's official Personal API, with a key each person creates for their own account. Other Obsidian plugins sign in unofficially with a Garmin email and password, which exposes more data. We chose the official API because unofficial logins broke repeatedly in 2026 and we don't want to handle people's Garmin passwords.

## Considered Options

- **Unofficial login** — more metrics, but it breaks when Garmin changes its sign-in, and it needs the person's password.
- **Garmin's business API** — needs Garmin's approval, a client secret and a server, so it doesn't suit a plugin that runs only on the person's computer.

## Consequences

- Metrics the Personal API doesn't return can't be offered.
- Keys expire after at most one year, so people have to replace them.
- Garmin's terms allow a key to be used only by its owner, with tools they "develop or operate for your own use". Wristlog can't ship a shared key or run a server that holds other people's keys.
- The Personal API is for non-commercial use, so a paid version would need a different way to get the data.
