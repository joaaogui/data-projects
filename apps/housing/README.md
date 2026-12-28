# Housing operations

Run these commands from `apps/housing`.

## Administrator

With no database configured in development, run `node scripts/setup-admin.mjs` in a private terminal. Choose a unique password of 12–500 characters. Sign in as `admin`. The local account is stored in the ignored file `.env.housing-account`.

For a database-backed installation, run `node scripts/setup-admin.mjs --database` from a trusted terminal with the target DATABASE_URL or POSTGRES_URL already exported and the housing schema installed. This creates a missing account or replaces an unclaimed first-login account. An initialized account keeps its password. Existing sessions from the old login implementation require a new login.

## Local listings

For development without database credentials, start the dev server and run `node scripts/sync-local.mjs user@host` in another terminal. Use the SSH account on the scraper host with the housing-scraper directory. Leave it running. Restart it after a disconnect, restart or cache cleanup.

The watcher checks the published snapshot every five minutes. It copies changed listings and gallery data into .next/cache/housing-data. It does not start scraping or publish changes. Compare /api/snapshot/version with the latest successful publication if listings look old.
