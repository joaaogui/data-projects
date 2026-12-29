<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Housing working agreement

Read [README.md](README.md) before operating the portal, troubleshooting data or changing authentication. It contains startup steps, the source map and read-only diagnostics. Use paths relative to this checkout. Historical reviews in the root docs/analysis directory may describe older behavior.

- Keep the UI in Brazilian Portuguese. Default to Belo Horizonte when city selection is missing. Preserve explicit `selectedCities: []` as all enabled cities and keep other cities available.
- Keep the main filter bar compact. Changes inside the dialog are drafts until Apply. Cancel, Escape and backdrop dismissal must discard them, including hidden-city changes. Keep detailed neighborhood research in expanded cards.
- Keep Sam’s Club and McDonald’s layers independently selectable. Distances are approximate straight-line kilometers to OpenStreetMap points. Preserve attribution and avoid implying travel time.
- **AVELL only.** Keep the scraper checkout and runner in `~/housing-scraper` on AVELL. Use SSH for scraper edits, tests and operations. Never copy the source to the Mac, this monorepo or a deployment. If AVELL is unavailable, report the blocker. The Mac may run the portal and mirror published data.
- Treat the Next.js portal, the external AVELL scraper and the local SSH mirror as separate processes. Check the requested cities before diagnosing BH freshness. Scheduled jobs and the manual default target BH only. Keep scrape cities independent of browsing filters.
- Single-owner open portal: sign-in and session auth were intentionally removed so backend-saved filters, favorites, saved views, Q&A and the scrape panel work directly for anyone accessing the site. Keep `CRON_SECRET` on `/api/scrape/cron`, same-origin checks (`requireSameOrigin`), rate limiting and input validation intact.
- Use fixtures or isolated development data for tests. Do not run a live scrape, initialize a production account or migrate a database as a smoke test. Keep credentials, SSH targets, local caches and personal data out of commits.
- Check the affected tests, typecheck and lint. For UI changes, verify the relevant flows in the README. Report which environment was actually checked. Update the README when behavior or operating steps change.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
