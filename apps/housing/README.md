# Housing

Housing is a Portuguese-language rental search and comparison app. The main use case is finding a home in Belo Horizonte (BH). Other cities remain selectable. The [live portal](https://housing.joaog.site) and a local checkout may serve different code and different listings.

Start with [agent instructions](AGENTS.md) for product constraints. All paths below are relative to `apps/housing` unless specified.

## Scraper location

**AVELL is the only machine allowed to store or run the Housing scraper and its runner.** Work over SSH in `~/housing-scraper` on AVELL, including for edits, tests and restarts. Keep the checkout, browser automation and runner credentials there. Do not copy or clone them to the Mac, this repository, CI or Vercel.

The Mac can run the portal and `scripts/sync-local.mjs` to mirror published listings and galleries. Leave `HOUSING_SCRAPER_DIR` unset on the Mac. If AVELL is offline, use cached data or fixtures for portal work and report that scraping is unavailable. Do not start a replacement worker elsewhere.

## Run locally

Use Node.js 22 or newer and the pnpm version pinned in the root package.json. On a fresh checkout run `pnpm install --frozen-lockfile` at the repository root. Then run

```sh
cd apps/housing
pnpm dev -H 127.0.0.1
```

Open [the local portal](http://127.0.0.1:3005). Without a database or a local mirror it can display the bundled sample. A working page alone does not prove that listings are current.

### Get published listings without production credentials

Leave `DATABASE_URL`, `POSTGRES_URL` and `HOUSING_SNAPSHOT_SOURCE` unset in the local process and its env files. In a second terminal, from this app directory, run

```sh
node scripts/sync-local.mjs user@host
```

Replace `user@host` with the authorized SSH destination for AVELL. Keep network addresses and credentials outside Git. The script expects a remote shell with Node on PATH and `housing-scraper` under the remote home directory. It reads the published snapshot through the runner's database configuration. Only the listing and gallery payloads and their metadata need to cross SSH.

The watcher checks the content hash every five minutes and switches `.next/cache/housing-data/current` to a new copy when it changes. Leave it running. Restart after disconnection, reboot or cache cleanup. “Snapshot current” means the mirror matches the published data. It says nothing about whether a worker is scraping.

### Choose a data source

| Goal | Configuration | Expected source |
| --- | --- | --- |
| Reproduce a fixture issue | `HOUSING_SNAPSHOT_SOURCE=file` | Committed seed and photo files, even with a mirror |
| Browse recent listings locally | Development without DB credentials, watcher active | Local mirror, falling back to committed files when absent |
| Exercise database behavior | Dedicated development database | Active Neon snapshot, with file fallback if absent |

The file option only controls snapshot reads. It does **not** disable database writes elsewhere. Restart Next after changing environment settings.

## Trace a refresh

1. The portal's authenticated `POST /api/scrape/run` enqueues or cancels a job in Neon. It does not launch a process. With no explicit cities the route defaults to BH only. Browsing filters do not change the scrape cities. Other cities require explicit selection in the scrape panel or API. Check the request payload for the actual scope.
2. Separately, [vercel.json](vercel.json) schedules [the cron route](src/app/api/scrape/cron/route.ts) daily at 09:00 UTC. It requires `CRON_SECRET` and requests **BH only**, with a five-page limit. Check the worker and publication timestamp after enqueueing.
3. The external runner on AVELL consumes jobs and publishes snapshots. The scraper checkout is separate from this monorepo. Inspect its own instructions and process manager before starting another worker. The heartbeat key named `mac` is a legacy identifier, not a reliable host name.
4. [Snapshot storage](src/lib/snapshot-store.ts) follows `housing.snapshot_pointer` to `housing.snapshots`, validates the payload and caches by content hash. The pointer cache lasts 30 seconds. A read error can leave the previous snapshot visible.
5. [The portal refresh hook](src/components/portal/use-scrape-status.ts) checks the version every five minutes and on visibility changes. The header warns after 36 hours. The timestamp describes the snapshot as a whole, not each city.

### Diagnose missing listings

Run these read-only checks from a machine that can reach the intended environment.

```sh
curl -fsS http://127.0.0.1:3005/api/snapshot/version
curl -fsS https://housing.joaog.site/api/snapshot/version
curl -fsS https://housing.joaog.site/api/scrape/status
```

| Observation | Next check |
| --- | --- |
| Production version endpoint returns 404 | Verify the deployed revision includes that route. A local commit does not deploy it. |
| Local updatedAt is older | Check the mirror process, SSH connection, file override and DB selection. Allow for both polling intervals. |
| Both timestamps are old | Check the last successful publication, requested cities and worker heartbeat before queueing anything. |
| Status says running but progress is unchanged | Queued jobs also appear as running. Check workerAvailable. Heartbeats expire after two minutes. Idle can also be an error fallback. |
| Versions match but a listing is missing | Compare city scope, saved filters, URL, favorites, eligibility and listing status. Check the listing ID against the published data. |
| Only one device cannot open the site | Compare DNS resolution and HTTP response on that device and another. Check local VPN and resolver settings before changing the deployment. |

## Administrator and private data

Public browsing works without an account. Preferences, Q&A and manual scrape requests require authentication. Check `GET /api/auth/session` in the current browser session. Never paste tokens, passwords or cookies into logs or issues.

- **Local development without a DB** — run `node scripts/setup-admin.mjs` in a private terminal. Choose a unique 12–500 character password. The ignored `.env.housing-account` file is created exclusively.
- **Database setup** — after verifying the target and installed schema, run `node scripts/setup-admin.mjs --database` in a trusted terminal with `DATABASE_URL` or `POSTGRES_URL` exported. This writes to the selected database. It creates a missing account or replaces an unclaimed first-login account. It cannot reset an initialized account.

Sign in as `admin` at `/login`. There is no default password. Sessions expire after 30 days. Logout revokes the current session. A password change invalidates earlier sessions across devices. The optional `HOUSING_AUTH_TOKEN` is a legacy API credential. Keep it out of browser code.

## Code map

| Task | Start here |
| --- | --- |
| Initial page and UI state | [Server page](src/app/page.tsx), [portal controller](src/components/portal/use-portal-controller.ts) |
| Query, sort, count and score | [Properties route](src/app/api/properties/route.ts), [query](src/lib/property-query.ts), [scoring](src/lib/scoring-engine.ts), [benchmarks](src/lib/benchmark-stats.ts) |
| Filter defaults, reset and saved state | [Parser](src/lib/property-filters.ts), [state](src/lib/filter-state.ts), [URL](src/lib/filter-url.ts), [saved views](src/lib/saved-views.ts), [controls](src/components/portal/filters/) |
| Listing details and nearby places | [Card](src/components/portal/property-card.tsx), [Leaflet map](src/components/property-map-view.tsx), [distances](src/lib/bh-places.ts), [branch data](src/data/bh-places.json) |
| Accounts, preferences and Q&A | [Sessions](src/lib/auth.ts), [account storage](src/lib/auth-account.ts), [preferences](src/app/api/preferences/route.ts), [Q&A](src/app/api/qa/route.ts), [stream](src/lib/qa-stream.ts) |
| Producer compatibility and job state | [Shared contract](../../packages/housing-contract/src/index.ts), [queue](src/lib/scrape-jobs.ts), [local sync](scripts/sync-local.mjs) |

## Verify changes

Use a disposable development environment without production credentials. From this directory run `pnpm typecheck`, `pnpm lint` and `pnpm test`. For a focused check use, for example, `pnpm exec vitest run src/components/portal/filters src/lib/filter-state.test.ts`.

For UI changes check desktop and mobile. Start with a fresh browser profile, confirm BH, cancel a draft change, apply another, clear all, reload and check saved state. Compare list and map results. Test private actions signed out and signed in with a local account.

For a release, distinguish local commit, remote branch, deployment and published data. Verify the deployed revision and the relevant behavior independently. A successful push does not prove a deployment, and deploying the portal does not refresh listings.
