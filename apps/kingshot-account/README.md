# Kingshot Account

A personal, read-only dashboard for one Kingshot player profile, backed by the documented MightPulse API. The game itself does not provide this app with screen access; profile data comes from the third-party API and may be cached upstream.

## Run locally

From the monorepo root, install dependencies and create `apps/kingshot-account/.env.local` from `.env.example`:

```bash
pnpm install
pnpm --filter kingshot-account dev
```

Open `http://localhost:3014`. Create an API key at [MightPulse](https://api.mightpulse.com/) after signing in with Discord, then set `MIGHTPULSE_API_KEY` and your in-game Governor ID. The API key is only used on the server.

## Data and limits

The app requests the `base`, `heroes`, `ranks`, `gov_gear`, and `troops` sections. MightPulse documents up to 60 requests per minute and 5,000 per day for a standard key. Player data can be up to an hour old; the dashboard shows the upstream cache time when supplied and its own fetch time. A manual refresh requests a five-minute freshness threshold, though the provider’s minimum refresh cooldown can still return its cached copy.

The profile endpoint does not expose every game screen or guarantee all progression details. Optional sections may be missing. This is an independent fan project and is not affiliated with the Kingshot publisher.

## Scripts

Run from the repository root with `pnpm --filter kingshot-account <script>`:

| Script | Purpose |
| --- | --- |
| `dev` | Development server on port 3014 |
| `build` | Production build |
| `start` | Production server on port 3014 |
| `lint` | ESLint |
| `typecheck` | TypeScript check |
