# Kingshot Account Dashboard Project Plan

**Goal:** Add a personal, read-only Kingshot account dashboard to the `data-projects` monorepo. It should show the owner’s current player profile and progression data from a supported Kingshot stats API, with clear freshness and missing-data states.

**Recommended first release:** A responsive web app, following the existing `brawl-account-coach` and `clash-deck-advisor` apps. Do not attempt to open Kingshot or inspect its screen: iOS does not allow one app to read another app’s foreground screen. The dashboard will query an API on the server.

## API decision and project boundary

There are two distinct sources to consider:

- **Kingshot Stats / its current API operator:** player lookup API documented with Governor ID and sections for base profile, heroes, ranks, and governor gear. The service requires an API key; current free-tier/pricing terms and permitted personal use still need confirmation before implementation.
- **Kingshot Alliance Command:** its account endpoint can read a user’s saved profile, goals, and inventory after OAuth consent. The profile is data the user saved in that service, so it is not necessarily live game sync. This is a possible fallback or later integration, not an interchangeable source.

Before coding the integration, confirm the current stats API hostname, signup/key flow, pricing and limits, data freshness, and terms. Do not reverse engineer private game endpoints, automate game login, or store Kingshot account credentials. Keep provider details behind an adapter so the dashboard can use another permitted source if the API changes.

## Initial scope

- One configured Governor ID, supplied through environment configuration; no multi-account login in MVP.
- Read-only player profile: name, kingdom, Town Center level, power, VIP, alliance, and last-active/fetched timestamps when returned by the provider.
- Optional data sections only when supported and available: heroes, kingdom ranks, governor gear, and charms.
- Overview page with a concise account summary, section cards, source/update timestamp, manual refresh, and clear unavailable/error states.
- Server-side API key only. Never return or log credentials to the browser.
- Cache successful responses for 30 minutes by default; show the provider’s source timestamp separately from the app fetch time. Respect provider rate limits and support a refresh cooldown.
- No AI recommendations, OCR, automatic game launch, screenshots, inventory entry, database, or background polling in MVP.

## Architecture

Create an independently deployable Next.js app at `apps/kingshot-account` using the monorepo’s existing Next.js 16, React 19, TypeScript, Tailwind, Zod, and Vitest conventions. Start from the small server/API boundaries in `brawl-account-coach`; use shared UI packages only where they fit. Assign port `3014` unless repository port usage has changed.

Keep provider calls in a server-only module. Parse and normalize upstream JSON into internal Zod-validated types. Build a provider adapter with typed outcomes for success, invalid configuration, not found, rate limited, provider unavailable, and malformed response. Add `/api/health` that reports configuration presence without exposing secrets and `/api/account` for cached account data and controlled refresh.

Do not add a database until the user asks for cross-device history. If a future phase tracks changes, persist timestamped snapshots with an explicit retention policy and distinguish observed values from provider timestamps.

## Implementation tasks

### 1. Validate provider access

- Confirm the current supported API documentation, endpoint, authentication scheme, lookup identifier, free quota/pricing, freshness guarantees, and terms.
- Test a single authorized lookup for the owner’s own Governor ID and record the exact fields returned; do not put a real key in the repo or plan.
- Decide whether the primary integration is the stats API or Kingshot Alliance Command OAuth. Do not implement both in the first release.
- If access or terms do not support the intended use, stop before building a misleading “live” dashboard and choose a clearly labeled manual/import fallback.

### 2. Scaffold the app

- Add `apps/kingshot-account` package/config files, environment example, scripts, and a unique dev/start port.
- Add the app to root documentation and workspace metadata. Update the lockfile using the repository’s established dependency policy.
- Add a health route that distinguishes missing credentials from an API outage without exposing credential values.

### 3. Implement provider adapter and normalized data

- Add provider client, Zod schemas, normalized account types, and typed errors.
- Request the smallest supported profile sections first; make optional sections independently fallible so one missing section does not blank the whole page.
- Add safe timeout, cache, and refresh rate limiting. Never log authorization headers, full credential-bearing URLs, or secret values.
- Add unit tests for normalizing fields, absent optional sections, stale timestamps, rate-limit responses, malformed data, and safe error mapping.

### 4. Build the dashboard

- Show Governor ID and account identity, Town Center level, power, kingdom/alliance, and the provider’s update time.
- Render heroes/gear/ranks only when the chosen provider returns them; label unsupported or unavailable sections accurately.
- Add refresh action, loading skeletons, empty states, provider-status banner, and responsive mobile layout.
- Include a short source attribution and a link to the provider’s documentation/terms.

### 5. Integrate and verify

- Add app scripts and document local setup in the app README and root README.
- Run the app’s unit tests, typecheck, lint, and production build after implementation.
- Verify health behavior with missing configuration and a live read-only lookup with the owner’s key.
- Check the dashboard at mobile and desktop widths and ensure refresh respects cache/rate-limit behavior.
- Deployment and custom-domain setup are a separate follow-up after the live integration works locally.

## Environment (provisional)

Use only after provider validation:

```dotenv
KINGSHOT_API_KEY=
KINGSHOT_GOVERNOR_ID=
```

The exact variable names and whether an API key is needed depend on the selected provider. Keep the key in local ignored environment configuration and the hosting platform’s encrypted secret store; never expose it as a `NEXT_PUBLIC_` variable.

## Acceptance criteria

- The app can display the owner’s account profile through a documented, permitted read-only provider integration.
- The API key remains server-side and is absent from responses, logs, and client bundles.
- UI shows when data was fetched and, where available, when the source says it was updated.
- Optional provider sections can be absent without breaking the profile view.
- Missing credentials, unknown Governor ID, throttling, and provider outages produce understandable states.
- No claim of real-time game-screen monitoring or live sync is made unless the provider explicitly supplies it.
