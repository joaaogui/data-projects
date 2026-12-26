# Moradia Radar: analysis of HEAD `209d2fc`

- **Date:** 2026-10-16 (run ~22:10–22:50 -03)
- **Target:** commit `209d2fc` ("feat(moradia): add structured runtime logging, fix geocode cooldown loop, and harden scoring/exclusions", committed 2026-10-16 21:46:56 -03). It was analysed in a detached worktree at `/tmp/moradia-analysis/head`. Uncommitted edits in the live checkout (another agent was editing it during the run) are **not** covered.
- **Method:** read-only and offline. No Neon, scraping, geocoding, LLM or dev-server requests were made, and no `.env*` file was read. Nine parallel analysts covered: the scoring engine, data and scoring behaviour, persistence and sync, external integrations, security, frontend, UX/accessibility, gates and architecture, and a reconciliation of the four earlier 2026-10-16 reports in this folder.
- **Verification status:** 178 first-pass findings. 115 were demonstrated by running code: harnesses against the real route handlers, the real `MoradiaPortal` in jsdom, the React Compiler itself, and scripts over the 4,407-row snapshot. Items marked **(verified)** were also re-checked independently by the supervising session. A separate pass where reviewers try to disprove each finding was **not** run, so treat the long tail as strong leads, not certainties.
- **No code was changed.**

## Bottom line

The engine is much better than in this morning's reports. 34 of the 71 earlier items are fixed, warm scoring dropped from ~627 ms to ~6–10 ms, and typecheck, lint, tests and build all pass at HEAD. Two big problems remain:

1. **There is no access control.** Anyone who can reach the app can rewrite the shared saved state, spend the Groq key, or take the UI down with a single request. When the app runs locally, they can also feed text to the Cursor agent and start scrapers.
2. **The ranking is skewed in ways the UI hides.** It has false SP corridor penalties, regexes that ignore accented words, a bias toward QuintoAndar listings, and a score that is presented like a 0–100 scale but isn't one.

## Gates at HEAD

| typecheck | lint | vitest | build | CI |
|---|---|---|---|---|
| ✅ | ✅ 0 errors, 13 warnings | ✅ 35/35 | ✅ First Load JS for `/` 384 KB gzip | ❌ no workflow runs any moradia gate **(verified)** |

- **Coverage (v8):** 34.8% of statements. `scoring-engine.ts` is at 92.4%, while every API route is at 0% (except photos, 20%) and `dataset-store`/`preferences-store` are at 8–9%.
- **Mutation sample:** only 7 of 21 mutated scoring constants were caught by the tests.

## 1. Fix first: security and integrity

1. **No authentication on any route except `/api/sync`** **(verified by grep)** (SEC-01, PERS-03, INT-02). An anonymous `text/plain` POST to `/api/preferences` returns 200 and is upserted into the shared Neon preferences row. `POST /api/qa {"action":"clear"}` wipes the whole chat history, and `/api/favorites` flips favorites. `README.md` links `housing.joaog.site` publicly. Whether Vercel Deployment Protection is enabled is not visible from code.
2. **One POST permanently crashes the UI** **(verified)** (SEC-03). `apps/moradia/src/app/api/qa/route.ts:1199` spreads the client-supplied `propertySnapshot` into the stored item without validation. `apps/moradia/src/components/property-chat-drawer.tsx:495` renders `{snap.neighborhood}` as a React child, so a snapshot whose `neighborhood` is an object throws on every render. There is no `error.tsx`/`global-error.tsx`, so the page stays dead across reloads until the item is removed by hand.
3. **Outside text reaches the local Cursor agent** **(verified)** (INT-03, SEC-04).
   - `qa/route.ts:43-44,1206-1226` appends every question, plus the client-controlled snapshot, verbatim to `~/.cursor/Empty/.card-questions-queue.jsonl`.
   - A `watch-card-questions.mjs` process was observed running and reading that file.
   - The local dev server listens on `*:3005` (`lsof`; Next's default hostname is `0.0.0.0`), so any host on the network can deliver text into that agent's input.
   - Whether cross-site browser requests to localhost succeed depends on the browser's local-network protections. That part is not verified.
4. **`/api/scrape/run` launches processes for anyone** (SEC-05, INT-01). It spawns a detached `node` child with arguments taken from the request body, `maxPages` has no upper bound, and the child inherits the full `process.env` with all secrets. This was established from source only. It was deliberately not executed, because it would start a real scraper.
5. **`/api/qa` can drain the Groq key** (SEC-02). The analyst demonstrated a ~2 MB prompt per request, with no rate limit and no size caps. `packages/shared/src/rate-limit.ts` exists but no moradia route imports it.

**Fix direction:**
- One owner credential enforced centrally in a Next 16 `proxy.ts`.
- Zod validation with size caps on every body.
- Run `next dev -H 127.0.0.1`.
- Give the scraper child only the env vars it needs.
- Remove the queue write from the public endpoint, or gate it.

## 2. Ranking correctness

6. **The SP "Efeito Bunker" rule fires on mentions, not on the listing's street** **(verified, `apps/moradia/src/lib/scoring-engine.ts:976-977,1060-1064`)** (SCORE-01). The corridor regex tests `combinedMicroText`, which is description + title + nearby-place names. As a result, 103 of 142 SP flags come only from phrases like "fácil acesso à Av. Santo Amaro" or a nearby "Hospital 9 de Julho". Each flag costs 60–119 points. Example: an Indianópolis listing drops from rank 126 to rank 3277.
7. **Accented words never match** **(verified with an independent probe)** (SCORE-02). Without the `u`/`v` flag, `\b` does not treat accented letters as word characters. `/\b([uú]ltimo andar)\b/i` misses "último andar" but matches "ultimo andar", and `\bsof[aá]\b` misses "sofá". 307 listings would change score if this were fixed.
8. **The furniture classifier misreads negations** (SCORE-03). "Será alugado sem mobília", "não está mobiliado" and "sem cama e sem sofá" are all classified `FULLY_FURNISHED`, a 42-point swing for 4 snapshot listings. Separately, unknown furniture still becomes `UNFURNISHED` and earns the +15 bonus for 996 listings (P-12, still open from the earlier reports).
9. **Budget sliders can contradict themselves** (SCORE-04, SCORE-05).
   - Some slider combinations break the budget invariants, so listings inside the ideal budget are excluded until a reload sanitises the weights.
   - `comfortFloor = max(3500, budgetIdeal - 1000)` (`scoring-engine.ts:3794`) inverts the budget tiers whenever the ideal is below R$ 3,500.
10. **QuintoAndar is favoured** (DATA-01, medium confidence).
   - Inside the same neighbourhoods, QuintoAndar rows score +21.9 points more than other portals' rows.
   - The SP top 50 is 50/50 QuintoAndar.
   - The "Anti-Velharia" preset excludes 51% of ZAP rows versus 17% of QuintoAndar rows.
   - The cause (provider-dependent `condition` and nuance fields) is an inference; the gap is measured.
11. **`totalMonthly` means two different things** (DATA-03). 1,741 QuintoAndar rows (ids `8xxxxxxxx`) include a ~3.9% fee; all other rows do not.
12. **Chat ranks differently from the portal** (SCORE-06, GATE-01, DATA-08). `/api/qa` ranks with `DEFAULT_WEIGHTS` and includes the BSB benchmark rows.
13. **Smaller issues** (SCORE-07..12):
   - The word "cobertura" in boilerplate earns a false penthouse tag.
   - The RJ modernity relaxation becomes a tightening when `minModernityScore` < 56.
   - "portaria virtual"/"biometria" counts as a 24h doorman.
   - `parseCommuteMinutes("1h 20min")` returns 20.

## 3. What the user sees vs what is computed

14. **The score looks like 0–100 but isn't** **(verified with an independent run)** (UX-01). With the saved weights, eligible active listings have median 127.5, max 242.0 and min −43.6, and 75.4% score ≥ 100. The strictest preset, "≥ 85 pts", still keeps 84.1% of listings.
15. **The breakdown chips show 7 of the 10 score components** (UX-02), so the displayed numbers don't add up for 98.8% of eligible listings. The commute term is explained nowhere for 1,107 of them. The engine's own `breakdown` does reconcile with `finalScore`; only the display is incomplete.
16. **The saved filters hide every city's top 20 and 19 of the 20 favorites** (DATA-02). The default sort is by modernity, not by score.
17. **Search is accent-sensitive** (UX-03): "funcionarios" finds 1 listing, "funcionários" finds 130.
18. **500 ineligible active listings are hidden** behind a counter that reads "Exibindo 3790 de 3790" (UX-04).
19. **Map positions look exact but aren't** (UX-05, UX-06, INT-27). Pins and the "a X km do Escritório" distance use made-up or neighbourhood-level coordinates, shown as if exact. "Tempo até o Escritório" is a single constant per neighbourhood.
20. **Photo galleries mix in other apartments** (DATA-06, medium confidence). 63.7% of cached QuintoAndar photos that carry a readable listing id belong to *another* listing, and 17 of the 20 favorites are affected.
21. **Failures are silent nearly everywhere** (UX-14, UX-15, UX-17).
   - There are a11y gaps (UX-20..23): no pressed/selected state, labels given only as placeholders, nested interactive controls, no live region for chat answers.
   - Mobile touch targets are ~18–28 px (UX-12, estimated from code).

## 4. Frontend, sync and persistence

22. **The React Compiler silently skips `MoradiaPortal` and `PropertyMapView`** (FE-01, GATE-03). The causes are the `try/finally` blocks in `moradia-portal.tsx` (lines 2072, 2380, 2566 and 2902, **verified**) and refs read during render in the map component. The lint config enables only `rules-of-hooks` and `exhaustive-deps`, so nothing reports this.
23. **Every card hover re-geocodes and rebuilds every map marker** **(verified)** (FE-02). The map receives `filteredProperties.slice(0, visibleCount)` (`moradia-portal.tsx:5898,6674`), a new array on each render, and its geocode effect depends on `properties`. Ten hovers cost about 20 extra `/api/geocode` POSTs and 1,400 marker rebuilds. The earlier reports' P-51 fixed the original cause, but the symptom is back through this path.
24. **Hydration mismatch** (FE-03, UX-19). The header "Base: dd/mm hh:mm" badge is formatted in the server's time zone (UTC on Vercel), which differs from the browser's.
25. **The whole dataset ships on every load** (FE-06, PERS-05, GATE-08). That is 11.9 MB raw (1.7 MB gzip) in the RSC payload, sent again by `/api/dataset`. That route may exceed Vercel's 4.5 MB function response limit. This is an inference and needs a live check.
26. **Cross-device sync loses edits:**
   - A dataset refresh applies server preferences without the unsaved-edit guard (PERS-01, reproduced with the real component in jsdom).
   - Reverting a change within the 300 ms debounce leaves sync permanently blocked (FE-04; P-40 still open).
   - Saves are whole-document last-write-wins (PERS-02).
   - Failed saves are reported as success (PERS-09).
27. **`focusCardInList` and chat property chips silently wipe all the persisted, shared filters** (FE-05, UX-16).
28. **`/api/sync` cannot ingest the dataset** (PERS-04). Above 1,365 rows a single statement exceeds Postgres's 65,535 bind-parameter limit, and the real 4,407 rows overflow drizzle's stack. There is no transaction and no cleanup of rows that were removed.
29. **Fragile reads** (PERS-06, PERS-07). A torn snapshot file becomes an empty 200 dataset, and one malformed jsonb row breaks the ranking, with no error boundary.
30. **Request-time file writes** (GATE-07, PERS-08, PERS-20, INT-29). On Vercel they go nowhere durable. Locally they dirty tracked files: `photos-cache.json` in the live tree changed during the run.

## 5. Engineering hygiene

- **No CI covers moradia** (GATE-02). The server layer is essentially untested (GATE-04).
- **Oversized client component** (GATE-10, UX-35): `MoradiaPortal` is a single 5,584-line component with 61 `useState` hooks.
- **Runtime-mutated JSON in git** (GATE-09): 17.3 MB is tracked.
- **Hard-coded home path** (GATE-06, FE-18, SEC-14): `/Users/joao.guilherme/...` appears in 4 routes and leaks into UI text and 500 error bodies.
- **The Gemini path is dead code** (INT-05, GATE-15): only Groq is ever called.
- **No README or `.env.example`** (GATE-18): 9 env var names are undocumented.

## 6. What's solid

- **Ordering and arithmetic:** ordering is deterministic, and the engine's breakdown sums exactly to `finalScore`. No NaN or Infinity appears across 6 weight sets × 4,407 rows.
- **Engine robustness:** weight sanitisation is robust, neighbourhood keys are city-prefixed (no collisions), and WeakMap caching gives ~6–10 ms warm scoring.
- **Snapshot:** structurally clean, with 0 duplicate ids or URLs and 0 mojibake, and every favorite/compare/QA key resolves.
- **Photos route:** has a tested https + host allowlist (no SSRF into internal hosts).
- **Type hygiene:** 0 `any`, 0 `ts-ignore`, 0 `eslint-disable`.
- **Build:** needs no env vars.
- **UI:** the photo gallery modal is genuinely accessible.

## 7. The four earlier reports vs HEAD

71 items. 34 fixed, 16 partly fixed, 14 open, 5 unverifiable, 1 obsolete, 1 not a defect, 0 marked regressed (but see item 23).

**Still open:**
- No auth (P-03).
- Unknown furniture rewarded as unfurnished (P-12).
- Weights don't act as percentage contributions (P-20).
- No provenance or confidence per field (P-21).
- Neighbourhood tables are hard-coded without source or date (P-22).
- Revert during the debounce (P-40).
- Non-atomic Neon sync (P-46).
- The photo fallback chain can take ~49 s (P-49).
- Static "Conectado à sessão" indicator (P-63).
- Gemini never called (P-64).
- No CI (P-65).
- Stale README (P-66).
- Oversized modules (P-67).
- Redirect hardening (P-02).

**Stale numbers in those reports:**
- 5,133 rows → 4,407.
- Snapshot 21.6 MB → 11.9 MB.
- Warm scoring 627 ms → ~6–10 ms.
- Active elevator hard-exclusions 791 → 33.

## 8. Data profile (HEAD snapshot)

- **Size:** 4,407 listings, 4,351 active.
- **By city:** SP 2,176, BH 864, CP 704, RJ 602, BSB 61 (benchmark).
- **By provider:** QuintoAndar 2,634, ZAP 1,434, VivaReal 227, Imovelweb 85, Netimoveis 27.
- **Missing fields:** construction year 92.2%, exact floor 81.4%, total floors 83.6%, nearby places 60.5%, furnished unknown 24.8%.
- **Geocache:** covers 3.7% of rows. 3 BH addresses are mis-pinned by 4–6 km.
- **photos-cache:** 53% of entries are orphans, and it covers 9.2% of listings.
- **Duplicates:** 8.9% of eligible rows sit in near-duplicate clusters.
- **"Novo" badge:** 89.5% of listings carry it.

## 9. Suggested order

1. Auth, validation and binding to localhost (closes section 1).
2. Engine quick fixes: SP rule on the street only, Unicode-aware boundaries, furniture negations, sanitising weights before scoring.
3. Make the score honest in the UI: the full 10-component breakdown, a fixed scale or presets, accent-insensitive search, visible hidden-row counts.
4. A preference-sync state machine (dirty vs queued vs acked), and stop applying preferences from `/api/dataset`.
5. CI for moradia, route tests, the compiler-aware lint rules, and splitting `MoradiaPortal` so the compiler can optimise it.
6. Data: per-provider modernity normalisation, fee-normalised `totalMonthly`, filtering gallery photos by listing id.

## 10. Not covered and caveats

- The uncommitted live-tree edits, and the external scraper in `~/.cursor/Empty`, were not read.
- Nothing was checked live: Vercel Deployment Protection, Vercel body limits, Neon contents and real browser rendering are all unverified. The mobile, touch-target and contrast judgements are estimates from code.
- The disprove-each-finding pass was not run.

## Raw material

Full per-finding details (evidence, failure scenario, reproduction command) are in `/tmp/moradia-analysis/scratch/reports/*.json`. The scripts and harnesses are in `/tmp/moradia-analysis/scratch/<dimension>/`. These live in `/tmp` and will not survive a reboot. The worktree at `/tmp/moradia-analysis/head` can be removed with `git worktree remove /tmp/moradia-analysis/head`.

## Appendix A — all first-pass findings (178)

Severity is the analyst's rating; **Repro** = demonstrated by running code. Paths are relative to `apps/moradia/` unless they start with `packages/`, `.github/` or another repo-root folder.

| ID | Severity | Category | Confidence | Repro | Location | Finding |
|---|---|---|---|---|---|---|
| DATA-01 | high | data-quality | medium | yes | `src/data/seed-snapshot.json:1` | Provider-dependent modernity/nuance inputs give QuintoAndar rows a +21.9 point advantage within the same neighborhood |
| INT-01 | high | security | medium | no | `src/app/api/scrape/run/route.ts:193-224` | scrape/run spawns a detached node child from unvalidated, unauthenticated request fields with the full process.env |
| INT-02 | high | security | high | yes | `src/app/api/qa/route.ts:1037-1136` | Q&A store can be wiped, edited or read by any caller: unauthenticated clear/delete/answer and GET returning every snapshot |
| INT-03 | high | security | medium | yes | `src/app/api/qa/route.ts:1205-1226` | Every Q&A question and client-supplied snapshot is appended verbatim to a queue file read by a Cursor agent (prompt-injection channel into a coding agent) |
| PERS-03 | high | security | medium | no | `src/app/api/qa/route.ts:1037-1040` | Destructive write routes have no authentication (QA clear, preferences overwrite, favourites); /api/sync is the only guarded route |
| SCORE-01 | high | correctness | high | yes | `src/lib/scoring-engine.ts:1060-1067` | SP 'Efeito Bunker' corridor rule fires on mentions in the description or nearby-place names, costing 60-119 points per listing |
| SEC-01 | high | security | high | yes | `src/app/api/preferences/route.ts:75-100` | No authentication, authorization or Origin check on mutating routes (except /api/sync): anonymous overwrite of shared preferences/favorites and wipe/forge of Q&A |
| SEC-02 | high | security | high | yes | `src/app/api/qa/route.ts:926-943` | /api/qa spends the Groq key on unauthenticated, unthrottled, client-controlled prompt content (~2 MB per request demonstrated) |
| SEC-03 | high | reliability | high | yes | `src/components/property-chat-drawer.tsx:495` | One anonymous POST permanently crashes the entire client UI (poison-pill Q&A item: propertySnapshot.neighborhood as an object) |
| SEC-04 | high | security | medium | no | `src/app/api/qa/route.ts:1206-1222` | Public anonymous question text is delivered into the local Cursor agent's console (indirect prompt-injection channel into a privileged dev agent) |
| SEC-05 | high | security | medium | no | `src/app/api/scrape/run/route.ts:217-224` | /api/scrape/run is an unauthenticated process spawner: full process.env passed to the child, unbounded maxPages, hard-coded home path, reachable from the LAN or any web page when served locally |
| UX-01 | high | product | high | yes | `src/components/moradia-portal.tsx:5666-5712` | Score is unbounded (median 128.6, max 242, 76% above 100) but is labelled and filtered as a 0-100 scale; min-score slider and presets barely filter |
| UX-02 | high | ux | high | yes | `src/components/moradia-portal.tsx:6463-6511` | Score breakdown shows 7 of 10 components, so displayed numbers never add up to the score (98.8% of eligible listings; all 50 of the top 50) |
| DATA-02 | medium | product | high | yes | `src/data/user-preferences.json:26-40` | Saved filters in user-preferences.json hide every top-ranked row and 19 of the 20 favorites |
| DATA-03 | medium | data-quality | high | yes | `src/data/seed-snapshot.json:1` | totalMonthly is not comparable: 1,741 QuintoAndar rows include a ~3.9% fee, split exactly by listing-id range |
| DATA-04 | medium | data-quality | medium | yes | `src/data/seed-snapshot.json:1` | modernityScore was re-baselined in the HEAD snapshot (median +10) and saturates at 100 for 10.6% of rows |
| DATA-05 | medium | data-quality | high | yes | `src/data/geocache.json:22-183` | Geocache: 3 mis-pinned BH addresses (4.4-5.8 km off), a geocoded placeholder street, and only 3.7% row coverage |
| DATA-06 | medium | data-quality | medium | yes | `src/data/photos-cache.json:1` | photos-cache.json galleries mix photos that carry other listings' ids (63.7% of id-parsable QuintoAndar photos) |
| DATA-07 | medium | correctness | high | yes | `src/data/property-qa.json:5` | Recorded fix for the Barra Olimpica listing is not reflected in HEAD scores: still RJ rank 103 of 395 |
| FE-01 | medium | performance | high | yes | `src/components/moradia-portal.tsx:2365-2383` | React Compiler silently skips MoradiaPortal and PropertyMapView; the lint gate cannot see it |
| FE-02 | medium | performance | high | yes | `src/components/property-map-view.tsx:581-654` | Every hover re-runs the map geocode effect (POST + discard previous result) and rebuilds all Leaflet markers because `properties` is a fresh array each render |
| FE-03 | medium | correctness | high | yes | `src/components/moradia-portal.tsx:3437-3442` | Header 'Base: dd/mm hh:mm' badge is rendered with the runtime time zone: server (UTC) and browser (BRT) text differ, so React regenerates the whole tree on every production load |
| FE-04 | medium | correctness | high | yes | `src/components/moradia-portal.tsx:2207-2216` | Preference save effect compares against the last ACKED snapshot: a revert during debounce leaves sync permanently blocked, a revert during an in-flight save is never persisted |
| FE-05 | medium | correctness | high | yes | `src/components/moradia-portal.tsx:1749-1767` | focusCardInList on a listing hidden by the current filters wipes all (persisted, shared) filters and renders every card at once |
| FE-06 | medium | performance | medium | yes | `src/app/page.tsx:6-13` | The whole 4,407-row dataset (11.3 MB JSON) is serialised into the RSC payload on every force-dynamic load, and /api/dataset re-sends it as one JSON response |
| GATE-01 | medium | correctness | high | yes | `src/app/api/qa/route.ts:360-401` | Q&A route ranks with DEFAULT_WEIGHTS on the committed snapshot with the BSB benchmark included, so its 'top options' disagree with the UI |
| GATE-02 | medium | ops | high | yes | `.github/workflows/monorepo-ci.yml:17` | No CI workflow runs any moradia gate (lint, typecheck, vitest or build) |
| GATE-03 | medium | performance | high | yes | `src/components/moradia-portal.tsx:1549-7132` | React Compiler is enabled but silently bails out on MoradiaPortal (5,584 lines) and PropertyMapView |
| GATE-04 | medium | testing | high | yes | `src/app/api/sync/route.ts:9-36` | The whole server layer is untested: 9 API routes, both stores and the logger sit at 0-9% coverage |
| GATE-05 | medium | testing | high | yes | `src/lib/scoring-engine.ts:3707-3888` | Mutation sample: 14 of 21 mutants of scoring constants survive, including the user's stated preference penalties |
| GATE-06 | medium | ops | high | no | `src/app/api/scrape/run/route.ts:13-263` | Scraper, photo extractor and raw data live outside the repo behind a hard-coded /Users/joao.guilherme path that also leaks to the public UI and a 500 body |
| GATE-07 | medium | reliability | medium | no | `src/lib/preferences-store.ts:132-160` | Request-time writes into tracked src/data and /tmp: nothing persists on Vercel without a DB, and locally runtime state dirties and enters commits |
| GATE-08 | medium | performance | medium | yes | `src/app/page.tsx:7-13` | Home page and /api/dataset ship the whole dataset: 11.8 MB JSON (1.7 MB gzip), above Vercel's documented 4.5 MB function response limit for the API route |
| GATE-09 | medium | maintainability | high | yes | `next.config.mjs:8-10` | 17.3 MB of runtime-mutated JSON is tracked in git (one single-line 11.9 MB blob rewritten per commit) and traced into every function including /api/sync and /api/favorites |
| GATE-10 | medium | maintainability | high | yes | `src/components/moradia-portal.tsx:160-1548` | A single 5,584-line client component plus UI-embedded domain logic: MoradiaPortal, with filters/benchmark/AI-prompt code living in the 'use client' file tests import |
| GATE-11 | medium | maintainability | medium | no | `src/app/api/favorites/route.ts:33-80` | Shared packages bypassed: no runtime validation despite zod, 5 routes return raw err.message, and error handling, logging and DB client are re-implemented per file |
| INT-04 | medium | reliability | high | yes | `src/app/api/geocode/route.ts:235-239` | Geocoding hits Photon/Nominatim with no global throttle, no single-flight and no Retry-After handling; the UI re-fires it on every portal render |
| INT-05 | medium | correctness | high | yes | `src/app/api/qa/route.ts:870-928` | Google/Gemini is never called: the Google key only gates the LLM branch, so a Google-only config silently yields the deterministic answer |
| INT-06 | medium | security | high | yes | `src/app/api/photos/route.ts:593-606` | Photos route passes the unvalidated provider param into execFile argv, with no concurrency cap and arbitrary provider:id cache keys |
| INT-07 | medium | reliability | medium | no | `src/app/api/photos/route.ts:32-50` | No backoff on 403/429/challenge pages from listing portals; browser UA and Zap private Glue API headers are spoofed to get around rate limits |
| INT-08 | medium | correctness | high | yes | `src/app/api/geocode/route.ts:96-159` | Photon 200 + any Nominatim failure (429, 5xx, timeout) is stored as a definitive not_found and never retried until restart |
| INT-09 | medium | data-quality | high | yes | `src/app/api/qa/route.ts:330-350` | A Neon write failure leaves the answered Q&A item in the UI for one response, then it disappears on the next poll |
| INT-10 | medium | reliability | medium | no | `src/app/api/qa/route.ts:1014-1020` | Q&A store: Neon calls have no timeout (one hang stalls the write lock and every poll), and the store grows without bound while being polled in full |
| INT-11 | medium | reliability | medium | yes | `src/app/api/scrape/run/route.ts:226-230` | Scrape job lifecycle: spawn failure is invisible and leaves a permanent 'running', cancel can SIGTERM an unrelated PID, and start has no lock |
| INT-12 | medium | correctness | high | yes | `src/app/api/qa/route.ts:587-618` | Deterministic Q&A fallback intent regexes use bare stems inside \b...\b, so inflected words never match (including the built-in quick prompt) |
| INT-13 | medium | correctness | medium | yes | `src/app/api/qa/route.ts:918-926` | LLM answers are not grounded by construction: no abstention rule, raw client text in the prompt, and the model is told to assert a Cursor delivery that is not verified |
| INT-14 | medium | ops | high | yes | `src/app/api/geocode/route.ts:14-70` | Geocode cache is not durable where the app is deployed and negative results are never persisted (60 cached vs 2,588 distinct addresses) |
| PERS-01 | medium | correctness | high | yes | `src/components/moradia-portal.tsx:2365-2383` | Dataset refresh applies server preferences without the unsaved-edit guard: pending edit is dropped and cross-device polling is muted |
| PERS-02 | medium | correctness | high | yes | `src/lib/preferences-store.ts:298-360` | Cross-device sync is whole-document last-write-wins; the stale-write guard is never used by the client and would silently drop writes if it were |
| PERS-04 | medium | reliability | high | yes | `src/lib/dataset-store.ts:553-608` | syncBatchToNeon cannot ingest the dataset in one call: Postgres bind limit, drizzle stack overflow, no chunking, no transaction, no prune |
| PERS-05 | medium | performance | high | yes | `src/app/page.tsx:6-13` | Entire 11.9 MB dataset is shipped in the page props and again by /api/dataset: no pagination, no conditional caching |
| PERS-06 | medium | reliability | high | yes | `src/lib/dataset-store.ts:189-222` | A torn or half-written snapshot file becomes an empty 200 dataset even though a good copy is cached in memory; JSON state files are written non-atomically |
| PERS-07 | medium | data-quality | high | yes | `src/lib/dataset-store.ts:337-342` | jsonb-backed arrays are read without runtime validation: one malformed row makes the whole ranking throw and there is no error boundary |
| PERS-08 | medium | reliability | medium | no | `src/app/api/photos/route.ts:104-116` | On Vercel the photos and geocode caches have no durable store: writes go to read-only paths or per-instance /tmp and diverge between instances |
| PERS-09 | medium | reliability | high | yes | `src/app/api/preferences/route.ts:88-100` | Persistence failures are reported as success: missing/failed DB reports persistedToDb true, DB read errors return 200 ok:true, QA save swallows DB errors |
| SCORE-02 | medium | correctness | high | yes | `src/lib/scoring-engine.ts:905-3052` | \b next to accented letters never matches, so accented Portuguese phrases are ignored (último andar, sol da manhã, área de serviço, água e gás, área privativa, sofá) |
| SCORE-03 | medium | correctness | high | yes | `src/lib/scoring-engine.ts:3041-3084` | Furniture classifier treats negated or 'sem mobília' text as furnished |
| SCORE-04 | medium | correctness | high | yes | `src/components/moradia-portal.tsx:4000-4028` | Budget sliders pass weights that break the budget invariants; listings inside the ideal budget are excluded until a reload sanitises the weights |
| SCORE-05 | medium | correctness | high | yes | `src/lib/scoring-engine.ts:3794-3805` | comfortFloor = max(3500, budgetIdeal - 1000) inverts the budget tiers when budgetIdeal < 3500 |
| SCORE-06 | medium | correctness | high | yes | `src/app/api/qa/route.ts:375-391` | /api/qa ranks with DEFAULT_WEIGHTS and includes the BSB benchmark, so chat scores and ranks disagree with the portal |
| SEC-06 | medium | reliability | medium | no | `src/app/api/scrape/run/route.ts:49-56` | Cancel action SIGTERMs whatever process currently owns a stale PID from .scrape-job.pid |
| SEC-07 | medium | security | high | yes | `src/app/api/qa/route.ts:1083-1087` | Anonymous caller can forge answers attributed to the Cursor agent and plant clickable attacker URLs in the owner's chat |
| SEC-08 | medium | reliability | high | yes | `src/app/api/favorites/route.ts:36-51` | No size limits: anonymous requests persist unbounded data in Neon that is then served to every visitor (favorites key, Q&A store, preferences.filters) |
| SEC-09 | medium | security | high | yes | `src/app/api/photos/route.ts:500` | /api/photos (GET) and /api/geocode (POST) let anonymous callers drive outbound requests, caches and (locally) headless-browser launches |
| SEC-10 | medium | security | medium | no | `src/app/page.tsx:7-13` | Unauthenticated reads expose the owner's personal relocation context, rent budget thresholds, favorites and full chat history |
| SEC-11 | medium | security | medium | no | `package.json:10-12` | Local server is reachable beyond the owner: default 0.0.0.0 bind, no Origin/CSRF protection, JSON parsed regardless of Content-Type |
| UX-03 | medium | ux | high | yes | `src/components/moradia-portal.tsx:786-789` | Free-text search is accent-sensitive: 'funcionarios' finds 1 listing, 'funcionários' finds 130 |
| UX-04 | medium | ux | high | yes | `src/components/moradia-portal.tsx:5811-5834` | 500 ineligible active listings (11.7%) are hidden by default, the counter reads 'Exibindo 3790 de 3790', and the opt-in label names only the rarest causes |
| UX-05 | medium | ux | high | no | `src/components/property-map-view.tsx:1371-1376` | Map pins and the 'a X,X km do Escritório' chip use fabricated or neighborhood-level coordinates but look exact; coordinate source is never shown |
| UX-06 | medium | ux | high | yes | `src/components/moradia-portal.tsx:6040-6048` | 'Tempo até o Escritório' (filter, sort and card label) is a per-neighborhood constant presented as a per-listing figure; the map shows a different measure |
| UX-07 | medium | ux | high | yes | `src/components/moradia-portal.tsx:6697-6701` | 47% of eligible listings (20 of the top 50) are scored from a hidden calibration table for neighborhoods that are not in the '20 Bairros' ranking users can inspect |
| UX-08 | medium | product | high | no | `src/components/moradia-portal.tsx:6918-7087` | Comparator is a stack of cards rather than a comparison: 5 data rows, no highlighting, silent eviction of the oldest item when adding a 5th |
| UX-09 | medium | ux | high | no | `src/components/moradia-portal.tsx:3422-3449` | Availability and freshness are asserted without per-listing evidence: no last-verified date, an always-green dataset badge, and verification covers only favourites + top 25 |
| UX-10 | medium | ux | high | yes | `src/components/moradia-portal.tsx:309-318` | Floor is unknown for 42% of eligible listings; any floor filter silently drops them and the card shows no 'andar não informado' cue |
| UX-11 | medium | ux | medium | no | `src/components/moradia-portal.tsx:4803-4815` | On phones/tablets the saved 'split' layout puts a 360 px pan-able map above the list with no active toggle; the card 'Mapa' button has no visible effect; layout state syncs across devices |
| UX-12 | medium | a11y | medium | no | `src/components/moradia-portal.tsx:4820-4824` | Most mobile controls are ~18-28 px tall (estimate), well below the ~44 px comfort size; 0ab44c5 'tighten toolbar' trimmed padding instead of restructuring |
| UX-13 | medium | ux | medium | no | `src/components/property-chat-drawer.tsx:318-326` | Floating 'Chat Imóveis' bubble overlaps the end of the list, 'Carregar mais' and the map preview card's action buttons |
| UX-14 | medium | ux | high | no | `src/components/moradia-portal.tsx:2218-2271` | Every client fetch failure is swallowed: no saving/offline indicator, no error toast, and preference sync retries forever in silence |
| UX-15 | medium | ux | medium | no | `src/components/moradia-portal.tsx:2557-2565` | In the hosted environment the scrape buttons stay enabled, fail with a 500 and show nothing; the banner that explains it prints a developer's local path with literal backticks |
| UX-16 | medium | ux | high | no | `src/components/moradia-portal.tsx:1737-1778` | 'Na Lista' / clicking a property chip in the chat can silently reset every filter (persisted to the shared DB) and render all listings at once |
| UX-17 | medium | ux | high | no | `src/components/property-map-view.tsx:159-190` | Map has no loading/error state (CDN failure leaves a blank rectangle) and plots only the first 30 results, with the remaining count tucked into a scrolling toolbar |
| UX-18 | medium | ux | medium | yes | `src/app/page.tsx:4-13` | No loading or error boundary for the page, and the initial payload carries the whole dataset (11.9 MB raw, 1.7 MB gzip) |
| UX-19 | medium | ux | medium | yes | `src/components/moradia-portal.tsx:3428-3447` | Header 'Base: dd/mm hh:mm' is formatted in the server time zone during SSR, so it differs from the browser's and causes a hydration mismatch |
| UX-20 | medium | a11y | high | no | `src/components/moradia-portal.tsx:4247-4287` | Selection state is visual only: nav 'tabs', ~50 filter chips, the view-mode group and the 'Detalhes' disclosure expose no aria-pressed / aria-selected / aria-expanded |
| UX-21 | medium | a11y | high | yes | `src/components/moradia-portal.tsx:4674-4683` | Search box, chat textarea and URL input are labelled only by placeholder (about 3.3:1 in light mode); two calibrator checkboxes have no label association |
| UX-22 | medium | a11y | high | no | `src/components/property-photo-showcase.tsx:557-600` | Photo mosaic uses role=button containers that wrap real <button> arrows, and the arrows are invisible to keyboard users until hovered; scrape-city chips nest a checkbox in a button |
| UX-23 | medium | a11y | high | no | `src/components/property-chat-drawer.tsx:353-362` | Chat drawer: answers are not announced, it acts as a full-screen modal on phones without dialog semantics or focus management, and the hidden bubble stays focusable |
| DATA-08 | low | correctness | high | yes | `src/app/api/qa/route.ts:375-384` | Q&A route ranks with DEFAULT weights and BSB included, so quoted scores/ranks differ from the portal; stored QA ranks are stale |
| DATA-09 | low | data-quality | high | yes | `src/components/moradia-portal.tsx:3445-3446` | No per-listing freshness data; isNewEntry never clears and 49 rows vanished without being deactivated |
| DATA-10 | low | performance | high | yes | `src/lib/dataset-store.ts:77-90` | photos-cache.json is 53% orphan entries and covers only 9.2% of listings |
| DATA-11 | low | correctness | medium | yes | `src/lib/scoring-engine.ts:3070-3084` | Furnishing classification: ~10 genuine misses, 867 unflagged rows get the full unfurnished bonus, and 29 hard-coded listing ids |
| DATA-12 | low | data-quality | high | yes | `src/data/seed-snapshot.json:1` | Sentinel and placeholder values: negative IPTU, zero condo/IPTU, 'Rua não informada', non-numeric street numbers, impossible counts |
| DATA-13 | low | data-quality | medium | yes | `src/data/seed-snapshot.json:1` | 8.9% of eligible rows sit in near-duplicate clusters (cross- and same-portal) |
| FE-07 | low | ux | medium | yes | `src/components/property-map-view.tsx:869-885` | Selected-property fitBounds effect re-fires on every resolvedItems change and fights the user's pan/zoom |
| FE-08 | low | correctness | high | yes | `src/components/property-chat-drawer.tsx:212-234` | Chat message highlight ring never clears after 'Ver N msg no Chat' (cleanup cancels the 2.6 s timer) |
| FE-09 | low | ux | high | yes | `src/components/property-chat-drawer.tsx:184-195` | One Escape press closes both the photo gallery and the chat drawer |
| FE-10 | low | performance | high | yes | `src/components/moradia-portal.tsx:3315-3350` | Photo-fetch 'dedup' only covers concurrent requests: expanding a card after using its photo arrows fetches /api/photos a second time |
| FE-11 | low | correctness | high | yes | `src/components/moradia-portal.tsx:2793-2805` | Lazy justification getters live on the prototype with #private state, so `{...evaluatedProperty}` copies silently lose shortJustification/narrativeJustification/detailedJustification |
| FE-12 | low | correctness | high | yes | `src/components/property-map-view.tsx:597-648` | Map 'GPS' badge can stay on forever (isGeocoding is only cleared by a non-cancelled run) |
| FE-13 | low | reliability | medium | no | `src/components/property-map-view.tsx:157-192` | Leaflet JS/CSS are injected from unpkg without SRI, and a load failure is cached for the whole session with no error UI |
| FE-14 | low | security | medium | no | `src/components/property-map-view.tsx:385-388` | Property key is interpolated unescaped into Leaflet divIcon HTML (data-prop-key) |
| FE-15 | low | performance | medium | no | `src/components/moradia-portal.tsx:2461-2476` | Chat polling re-downloads the entire (unbounded) history every 1.5-3.5 s while the drawer is open |
| FE-16 | low | ux | high | no | `src/components/property-chat-drawer.tsx:414-423` | One click on the drawer trash icon deletes the whole shared chat history (no confirmation or undo) |
| FE-17 | low | reliability | medium | no | `src/components/moradia-portal.tsx:6035-6038` | No error boundary: any render-time exception in the 7k-line client tree shows Next's generic client-side error screen |
| FE-18 | low | security | high | no | `src/components/moradia-portal.tsx:3572-3578` | Developer's local files…7268 tokens truncated…WHERE moradia.user_preferences.updated_at <= ${nowIso}` (389) with strictly monoto… |
| P-38 | partially-fixed | `src/components/moradia-portal.tsx:2236` | On a database error the store returns a local fallback and the API returns HTTP 200; the client ignores persistedToDb, acks a nondurable save, and after an HTTP failure the sync guard blocks GETs with no retry. Recommended: preserve pending changes, expose fa… | Fixed: the client computes durableOk = ok !== false && (persistedToDb !== false \|\| dbConfigured === false) (2236-2238), only then acks; otherwise it schedules a retry tick after 4 s (2265-2269). preferences/route.ts:99-100 sets persistedToDb = dbConfigured ? … |
| P-41 | partially-fixed | `src/app/api/qa/route.ts:1014` | The QA handler loads the full history before answering and replaces the whole stored array, so concurrent asks lose history (two synthetic asks returned 200 but one question survived); DB save exceptions disappear behind a successful response. Recommended: pe… | Fixed in-process: withQaWriteLock (1014-1020) wraps clear (1038), answer (1067), delete (1120) and the ask append (1251-1256), which reloads the latest items inside the lock after generating the answer outside it. Remaining: saveQaItems (330-350) still rewrit… |
| P-44 | partially-fixed | `src/db/schema.ts:169` | QA tables are created in request paths and absent from the Drizzle schema; no committed migration directory; recommended: formalize migrations. | Fixed: schema.ts:169-176 now defines propertyQa (added in 209d2fc) next to userPreferences (143-167). Remaining: preferences-store.ts:170-195 and qa/route.ts:116-137 still run CREATE SCHEMA/TABLE IF NOT EXISTS at request time; drizzle.config.ts sets out './dr… |
| P-47 | partially-fixed | `src/app/api/photos/route.ts:84` | Photo cache hits require more than six images so small galleries re-trigger external work; concurrent whole-cache read/modify/write loses updates; no expiry; orphan entries; proposal: per-listing entry with status/fetchedAt/expiry, single-flight, short expiry… | Fixed in process: one shared memPhotosCache object is mutated and saved (84-118), so in-process updates no longer overwrite each other; single-flight map (88, 520-523, 642-646); empty results get a 5-minute negative TTL (87, 637-639); in-memory verifiedComple… |
| P-54 | partially-fixed | `src/lib/geocoding.ts:428` | Known-street estimates skip live geocoding; unknown neighborhoods can be positioned near an office; expose source and confidence, allow refinement; label approximate locations. | Fixed: geocode/route.ts:213-214 attempts a live lookup for any street longer than 3 chars regardless of the known-street table, which is now only the instant fallback (geocoding.ts:444-454). Remaining: no UI shows PropertyCoordinate.source or final (grep for … |
| P-05 | unverifiable | `src/types/moradia.ts:65` | Routine synchronization never refreshes details for known listings: the worker skips known IDs (scrape-sync-job.ts:541, scrape.ts:735) and merge discards incoming details (merge.ts:291/324), so a rent change 3000->4000 stays 3000 while the export timestamp ad… | The logic is in the external workspace /Users/joao.guilherme/.cursor/Empty, which is outside the worktree and was not read. Portal-side observation: SlimPropertyRecord (types/moradia.ts:65-113) has no verifiedAt/updatedAt/lastSeen field (only deactivatedAt), … |
| P-06 | unverifiable | `src/components/moradia-portal.tsx:596` | Availability checks return isActive:true for HTTP 403/429/5xx and a missing URL; targeted verification includes inactive records and reactivates them (scrape.ts:786, scrape-sync-job.ts:240/311); export marks photo-less listings inactive (push-to-portal.ts:277… | Worker and exporter code are external and were not read. Portal-side only: moradia-portal.tsx:596-601 hides rows with no sample photos in the ACTIVE_ONLY view, consistent with the photo-less handling, and the type has isActive?: boolean with no unknown state … |
| P-07 | unverifiable | `src/data/seed-snapshot.json` | The exporter applies neighborhood allowlists, monthly total R$1,500-8,000, area 35-100 m2 and a modernity threshold (push-to-portal.ts:189), so the browser can only filter the retained inventory; the dataset is a curated sample, not the rental market. | Exporter is external. Consistent observation at HEAD: the committed snapshot has 4,407 rows (BH 864, RJ 602, CP 704, SP 2176, BSB 61) and the portal has no path to rows the exporter dropped. |
| P-69 | unverifiable | `src/lib/scoring-engine.test.ts` | Validation baselines: Vitest 24/25/31/33 passing, tsc passing, ESLint 17 warnings and no errors; the production next build hung without a diagnostic (exit 130), so build success is unverified. | I ran the two HEAD test files through a scratch vitest config (scratch/prior/vitest.head.config.mjs, root and cache in scratch): 2 files, 35 tests passed (33 in scoring-engine.test.ts plus 2 in portal-fixes.test.ts). tsc, ESLint and next build were not run by… |
| P-71 | unverifiable | `src/lib/scoring-engine.ts:2049` | Distances use coordinates rather than road routing and commute minutes come from textual neighborhood estimates; the two measures should not be presented as equivalent. | Data side unchanged: commute minutes still come from catalog/neighborhood text via parseCommuteMinutes (2049-2103) while distHubKm is a Haversine distance (geocoding.ts:484-510). How the two are labelled to the user needs a browser look at the cards and map t… |
| P-70 | not-a-defect | `src/lib/scoring-engine.ts:12` | Defaults (ideal R$5,500, max R$6,500, hard cap R$6,850, area 40-95 m2) and explicit Sao Paulo and Campinas penalties are configurable preference settings, not independently justified market thresholds. | Observation only and still accurate: DEFAULT_WEIGHTS (12-36) holds the same values and cityPreferencePoints is -18 for SP and -7 for CP (3848-3849); all are user-editable via presets/sliders and sanitised (38-63). |
| P-32 | obsolete | `src/lib/scoring-engine.ts:3576` | If numeric reranking still blocks interaction after the facts/rerank split, move it to a worker and discard responses from superseded preference revisions. | The stated condition is not met in the microbenchmark: warm rerank is 5.7 ms median (P-30), so no worker was introduced and none is needed on this evidence. computeDynamicProperties runs inside useMemo (moradia-portal.tsx:2604-2613) and a second time with inc… |
| P-01 | fixed | `src/app/api/photos/route.ts:19` | GET /api/photos accepted an arbitrary url parameter and fetched it with no destination validation (E2E cited photos/route.ts:371); a mocked run forwarded a loopback URL unchanged (SSRF primitive). Recommended: resolve URLs from validated stored listing IDs, r… | photos/route.ts:19-30 ALLOWED_LISTING_HOST_REGEX plus isValidAllowedListingUrl (https only, host must be quintoandar, zapimoveis, vivareal, netimoveis or imovelweb); fetchHtml:33-35 returns null for a non-allowlisted URL; GET:446-462 answers 400 for a url par… |
| P-04 | fixed | `src/app/api/sync/route.ts:11` | Sync checked the bearer secret only when MORADIA_SYNC_SECRET was configured (fail-open). | sync/route.ts:11-17 `if (!expectedSecret) { ... return NextResponse.json({ error: "Sync endpoint disabled: MORADIA_SYNC_SECRET not configured" }, { status: 503 }); }` then 19-22 returns 401 when the Authorization header differs (plain !== compare, not constan… |
| P-09 | fixed | `src/lib/scoring-engine.ts:3851` | The score total includes direct safety, commute and city adjustments that the returned breakdown omits: 4,974 of 5,133 records mismatch, omitted net adjustment -52.3..+10. Recommended: export every term and assert exact reconciliation after rounding. | scoring-engine.ts:3851-3877 builds breakdown with ten terms (neighborhoodPoints, modernityPoints, nuancesPoints, budgetPoints, furniturePoints, areaPoints, parkingPoints, safetyPoints, commutePoints, cityPreferencePoints) and finalScore is the rounded sum of … |
| P-11 | fixed | `src/lib/scoring-engine.ts:1336` | Absence of elevator text becomes 'no elevator' (scoring-engine.ts:1141/1265) and hard-excludes the listing; provider-specific rules never exempt tall QuintoAndar buildings. 1,306 listings lack elevator evidence; 791 active listings triggered the rule, only 20… | scoring-engine.ts:1336-1350 `hasNoElevator = hasExplicitNoElevatorText \|\| hasLowBuildingNoElevatorEvidence`; the second term requires totalFloors between 1 and 3, no elevator mention and no pool/gym/doorman amenity; there is no provider-specific rule and tall… |
| P-13 | fixed | `src/lib/scoring-engine.ts:3036` | Furniture detection mishandles placeholders and mixed evidence: 'Espaco para cama de casal' becomes fully furnished; an actual refrigerator plus space for a washing machine becomes unfurnished. Recommended: scope negation/placeholder handling per item. | scoring-engine.ts:3036-3049 strips space/capacity phrases ('espaco/lugar/cabe/comporta ... para cama/sofa/geladeira/maquina de lavar ...') and drops clauses with removal/negation wording before matching. Probes via classifyFurnitureTier: 'Quarto com espaco pa… |
| P-14 | fixed | `src/lib/scoring-engine.ts:3817` | Area bands ignore the configured sweet-spot settings and leave decimal gaps: 72 m2 +10, 72.5 m2 -10, 73 m2 +6. | scoring-engine.ts:3817-3834 uses weights.sweetSpotMinM2/sweetSpotMaxM2/minAreaM2/maxAreaM2 with contiguous comparisons (>=/<=, then < compactFloor, else -18). Probe: areaPoints for 71.9/72/72.5/73/95/95.5 m2 = 10/10/6/6/6/-18; with sweet spot 60-80, 75 m2 sco… |
| P-15 | fixed | `src/lib/scoring-engine.ts:1641` | Adding free-view evidence to an ambiguous floor range 0-3 can make the score worse (low-floor penalty -14 becomes -21/-22) while the explanation says the penalty was mitigated. | scoring-engine.ts:1641-1655 lowFloorPenalty = 18/14, reduced to 2 (sloped + free view) or 6 (free view or private patio) with a matching warning. Probe with floorRange {0,3}: no view -> nuancesPoints -14, final 149.3; with Vista livre -> nuancesPoints -2.5, f… |
| P-16 | fixed | `src/lib/scoring-engine.ts:3995` | 15 inactive listings receive ranks before UI availability filtering. | scoring-engine.ts:3995-3996 `for (const item of evaluated) { if (!item.eligible \|\| item.isActive === false) continue;` before any rank counter. Probe: 56 inactive rows (44 otherwise eligible), 0 with overall/city/neighborhood rank. Test scoring-engine.test.ts… |
| P-17 | fixed | `src/lib/scoring-engine.ts:3982` | Equal score and price are resolved by input order, so reordering the dataset changes ranks; recommended a stable provider/listing-ID tie-breaker. | scoring-engine.ts:3982-3989 sorts by eligible, finalScore desc, totalMonthly asc, then provider:id string compare; UI sort ends with a provider:id localeCompare (moradia-portal.tsx:842-843). Probe: evaluating the 4,407 rows in reversed input order changes 0 o… |
| P-18 | fixed | `src/lib/scoring-engine.ts:4003` | Neighborhood ranks use raw neighborhood text, which can split aliases into separate rank groups. | scoring-engine.ts:4003-4008 groups by `${cityCode}:${normNbLower}` where normNbLower comes from normalizeNeighborhoodKey (601-626). Probe: Jd. Guanabara and Jardim Guanabara properties receive neighborhoodRank 1 and 2 in one group. Test scoring-engine.test.ts… |
| P-19 | fixed | `src/lib/scoring-engine.ts:2100` | Unknown commute text defaults to 25 minutes. | scoring-engine.ts:2100-2102 `const res = { minutes: null, label: cleaned \|\| "Ref. BSB" };`. Probe: parseCommuteMinutes('depende do transito') -> {minutes:null,...}; 61 rows (the BSB benchmark) have commuteMinutes null. The commute filter skips null (moradia-p… |
| P-24 | fixed | `src/app/api/qa/route.ts:682` | QA furniture wording should derive from the tier: 237 semi-furnished rows retain a true Boolean that wins over the tier. | qa/route.ts:682-691 `const tier = snapshot.furnitureTier ?? prop?.furnitureTier ?? (prop ? classifyFurnitureTier(prop) : "UNFURNISHED")` drives the label and explanation; the raw Boolean is not consulted. Probe: 183 snapshot rows are SEMI_FURNISHED with raw f… |
| P-26 | fixed | `src/lib/scoring-engine.ts:38` | Runtime numeric validation of weights is missing, allowing invalid values to contaminate scores; reject non-finite and out-of-range weights. | scoring-engine.ts:38-63 WEIGHT_NUMERIC_BOUNDS, 80-94 sanitizeNum (non-number or non-finite -> default, else clamp), 136-153 cross-field ordering (area and budget). Test scoring-engine.test.ts:2881-2918 (strings, NaN and inverted ranges). Note it clamps rather… |
| P-29 | fixed | `src/components/moradia-portal.tsx:731` | Some semi-furnished properties are rejected and others admitted because the furniture filter combines the tier with the raw Boolean. | moradia-portal.tsx:731-756 filters on `p.furnitureTier ?? classifyFurnitureTier(p)` only; buildBenchmarkStats uses the same tier (978-979). Test scoring-engine.test.ts:2952-2984 asserts semi rows with raw true/false produce identical stats. |
| P-30 | fixed | `src/lib/scoring-engine.ts:3115` | Full scoring takes 820 ms first and 627 ms warm median (p95 686) for 5,133 rows because nuance interpretation, highlight extraction, furniture classification, floor parsing and text normalisation run on every reranking; proposal: extract stable facts once, ca… | Per-property WeakMap caches: staticPropertyMetaCache (3115-3124), furnitureTierCache (2984-2994), nuances caches (1284-1287); explanations are lazy getters on EvaluatedPropertyImpl (3517-3556). Probe (scratch/prior/measure.mts, Node v26.9.0, 4,407 rows, 15 sa… |
| P-31 | fixed | `src/components/moradia-portal.tsx:331` | Searching rebuilds searchable text for every candidate (varanda 16.2 ms median) vs 2.8 ms with precomputed text; recommendation: precompute search text with the same fields and normalisation. | moradia-portal.tsx:331-378 featureTextCache/searchHaystackCache WeakMaps keyed by the evaluated property object (invalidated whenever weights recompute the objects); used at 786-789. Probe via filterAndSortProperties (scratch/prior/search.probe.test.ts, whole… |
| P-39 | fixed | `src/components/moradia-portal.tsx:2287` | Commute-only edits do not trigger saving (payload at moradia-portal.tsx:1807, dependencies at 1897). | maxCommuteMinutes is in the serialized payload (2154; serializeExplorerFilters 1520) and in the effect dependency list (2287). |
| P-42 | fixed | `src/components/moradia-portal.tsx:2415` | An old QA poll can restore deleted messages in the UI: polling accepts any completed response independently of delete/clear mutations (exact-callback probe: count 0 -> 1). | moradia-portal.tsx:2415-2428 fetchQaItems captures qaMutationSeqRef at start and discards the response if it changed; the ref is bumped by delete (2490), clear (2512) and ask (2827); delete applies the server's returned items (2502-2504). |
| P-43 | fixed | `src/app/api/qa/route.ts:262` | QA deletion can resurrect bundled or stale questions because reads merge local file items back into the store (qa/route.ts:168); a mocked merge restored a deleted item and requested a DB rewrite. | qa/route.ts:262-296 maps over DB items only and upgrades a pending item to answered when the local file holds an answer for the same id; it never re-adds local items, so deleted ids stay deleted; delete and clear write to all mirrors (203-230). |
| P-45 | fixed | `src/lib/dataset-store.ts:611` | A repeated Neon sync leaves city and sourceSearch stale because the conflict-update mapping omits them. | dataset-store.ts:611 maps city to excluded.city and 652 maps sourceSearch to excluded.source_search in the onConflictDoUpdate set clause; every inserted column (557-606) has a matching update mapping (610-657). |
| P-48 | fixed | `src/components/property-photo-showcase.tsx:30` | A property is marked fetched before completion and cancellation leaves it permanently marked; card, modal and parent have independent fetching paths. | property-photo-showcase.tsx:23-76 fetchPropertyPhotosShared de-duplicates in-flight requests and marks completedPhotoFetchKeys only when the response is ok with a photo array (56-57); the portal effect marks fetchedPhotoKeysRef only after a non-cancelled reso… |
| P-50 | fixed | `src/components/property-map-view.tsx:250` | Map coordinates are deliberately moved into spirals and repelled from nearby pins/offices, so pins and connector lines imply the wrong street and move after sorting; distance text is computed before displacement. Recommended: preserve coordinates, cluster or … | property-map-view.tsx:250-343 resolveDisplayPoints keeps rawLat/rawLng (235-238, 265-271) and fans out only co-located groups (< 0.00015 deg or same street/number/neighborhood) by about 18-25 m, ordered by key (319-339) so sorting does not move pins; hub dist… |
| P-51 | fixed | `src/components/property-map-view.tsx:887` | The marker effect depends on the hovered property and recreates all markers on hover; coordinate separation runs 28 pairwise passes (about 1.26 million pair checks for 300 points). | Effect 1 (887-1088, deps leafletReady/resolvedItems/favoriteSet) builds markers once per dataset/favorites change and stores them in propertyMarkersMapRef (1085); Effect 2 (1090-1144) updates only the previous and next active marker and the connector on hover… |
| P-52 | fixed | `src/components/moradia-portal.tsx:5897` | Map-only mode receives the first 30 results but has no load-more action, so matching inventory disappears from map exploration. | moradia-portal.tsx:5897-5925 passes totalFilteredCount and onLoadMore (visibleCount += 30) to PropertyMapView and renders 'Carregar mais imoveis no mapa (x de y)'; property-map-view.tsx:1214-1223 adds a '+Mais (n de total)' control. TREE lists it as addressed. |
| P-53 | fixed | `src/components/property-map-view.tsx:581` | The geocoding queue stops early (40 properties, 32 requested, no next batch), finalisation overrides final:false for street estimates, and failed live lookups are returned as final; fallback locations are stored as resolved so later passes skip refinement. | Client: property-map-view.tsx:581-654 requests the first 32 not-final keys, adds a key to finalGeocodedKeysRef only when pt.final === true (617-620) and keeps scheduling retries while remainingCount > 0 (626-641). Server: geocode/route.ts:267-276 returns fina… |
| P-55 | fixed | `src/components/property-map-view.tsx:1195` | 'Ver Todos' fits only the dominant city. | The Ver Todos button calls fitMapToCurrentItems("ALL") (1195), whose ALL branch fits every present city plus all hubs (771-797); the dominant-city narrowing remains only for the automatic initial fit (815-833). |
| P-56 | fixed | `src/components/moradia-portal.tsx:2654` | Neighborhood filters merge distinct cities: options are keyed by neighborhood name alone and selection matching omits the city (Centro in BH, RJ and Campinas; Botafogo in RJ and Campinas). | Options are keyed `${p.cityCode}:${p.neighborhood}` (2654); with a city count other than 1 the chip token is city-qualified (5235-5240); matching compares CITY:name or normalised name per city (621-639). Test portal-fixes.test.ts:118 (RJ:Botafogo vs CP:Botafo… |
| P-57 | fixed | `src/components/moradia-portal.tsx:1737` | Chat history navigation only expands cards present in the current filtered list, so a question about a filtered-out property produces no visible navigation or explanation. | focusCardInList (1737-1778) now finds the property in the full evaluated list (evaluatedPropertiesRef, 1749-1752), resets all filters, enables BSB/ineligible/deactivated views as needed (1753-1762) and grows visibleCount before scrolling. |
| P-58 | fixed | `src/components/moradia-portal.tsx:431` | The 24-hour doorman filter accepts 'portaria virtual' or 'biometria' alone, which do not establish 24-hour coverage. | moradia-portal.tsx:431-438 matches doorman NightAndDayShift/24h or an explicit 24h phrase (portaria_24h, concierge_24h, portaria/porteiro/guarita/portaria remota followed by 24h or 24 horas); 'biometria' and 'portaria virtual' alone no longer match. Test port… |
| P-59 | fixed | `src/components/property-photo-showcase.tsx:801` | The photo modal declares aria-modal but does not move focus inside, contain Tab or restore focus; keyboard interaction can stay behind the gallery. | property-photo-showcase.tsx:801-813 saves document.activeElement, focuses the dialog on mount and restores focus on cleanup; 830-854 traps Tab/Shift+Tab inside the dialog; 885-889 role=dialog, aria-modal and tabIndex=-1. Source-traced only; browser interactio… |
| P-60 | fixed | `src/components/property-chat-drawer.tsx:278` | The chat clears drafts before the save completes and suppresses errors, so failed questions disappear. | property-chat-drawer.tsx:278-309 handleSend clears the draft only after onSubmitQuestion succeeds and otherwise sets submitError ('Seu texto foi preservado'); the portal throws on non-OK or ok:false responses (moradia-portal.tsx:2892-2897). |
| P-61 | fixed | `src/components/property-chat-drawer.tsx:353` | The closed chat drawer stays mounted and tabbable; chat and gallery do not fully manage modal focus. | property-chat-drawer.tsx:353-361 `aria-hidden={!open} inert={!open}` plus invisible/translate classes; focus moves to the textarea on open (262-269). The drawer is non-modal (no focus trap or focus return), which is acceptable for a side panel (inference). |
| P-62 | fixed | `src/components/property-chat-drawer.tsx:236` | Each chat poll replaces the history array and the scroll effect can move the reader to the bottom even when nothing changed; auto-scroll only on new messages. | property-chat-drawer.tsx:197-260 scrolls only when the drawer just opened, the length increased or the last item's signature changed; moradia-portal.tsx:2431-2444 keeps the previous array when the id/status/answer-length signature is unchanged. The 'near bott… |
| P-68 | fixed | `src/components/property-chat-drawer.tsx` | The chat drawer was untracked when reviewed, so a checkout of the latest commit did not reproduce what was analysed; include the chat drawer in the intended commit. | git show --stat 31dc49d lists apps/moradia/src/components/property-chat-drawer.tsx (+704); the file is tracked at HEAD (733 lines). The live checkout still has uncommitted edits (git status at session start), so HEAD does not equal the live tree. |

**Stale measurements in the earlier reports:**

- Row count: 5,133 (E2E, PERF, MEAS rows at the 20:20-20:31 working tree) -> 4,407 at HEAD (apps/moradia/src/data/seed-snapshot.json, updatedAt 2026-10-17T00:37:04Z = 21:37 -03); committed history: 4,958 (ef9887d), 4,021 (31dc49d).
- Active/inactive: 5,100/33 -> 4,351/56.
- City counts BH 1,166 / RJ 690 / CP 939 / SP 2,284 / BSB 54 -> BH 864 / RJ 602 / CP 704 / SP 2,176 / BSB 61.
- Provider counts QuintoAndar 2,649 / Zap 2,080 / VivaReal 273 / ImovelWeb 96 / Netimoveis 35 -> 2,634 / 1,434 / 227 / 85 / 27. Duplicate provider+ID keys and URLs: 0 / 0 -> still 0 / 0.
- Missing fields: construction year 4,802 (93.6%) -> 4,064 (92.2%); exact floor 3,971 (77.4%) -> 3,586 (81.4%); total floors 4,083 (79.5%) -> 3,686 (83.6%); nearby-place data 3,396 (66.2%) -> 2,667 (60.5%); raw furnished unknown 1,471 (28.7%; TREE 975 at 21:11) -> 1,095 (24.8%).
- Eligible under built-in weights 2,549 (E2E) -> 3,882 (3,838 active and eligible); rows matching the 20 curated neighborhoods 2,955 -> 2,291; rows using other calibrations 2,178 -> 2,116.
- QuintoAndar total != rent+condo+IPTU: 1,738 rows, R$43-223, median R$138 -> 1,743 rows (1,749 all providers), min R$1, max R$223, median R$137.
- Snapshot size: 21,563,286 B raw / 3,252,575 B gzip (MEAS; E2E '~22 MiB') -> 11,935,961 B raw / 1,697,098 B gzip. Photo cache: 5,068,759 B raw / 644,610 B gzip, 915 entries, 385 not in snapshot -> 5,082,334 B / 647,104 B gzip, 916 entries, 510 not in snapshot (8 entries with <= 6 photos).
- Illustrative summaries 7,096,506 B raw / 723,572 B gzip (MEAS) -> not re-measured and no longer the right comparison: the snapshot itself is now 11.9 MB with samplePhotos capped at 4 per row (max 4; was up to 179) and generatedDescription empty; approximate dataset-store page payload 11.8 MB raw / 1.70 MB gzip (file-level estimate, HTTP/Flight payload unmeasured).
- Top fields by uncompressed value bytes: samplePhotos 7,759,582 / placesNearby 2,358,582 / description 1,849,251 / generatedDescription 1,557,023 / amenities 814,328 -> samplePhotos 2,742,744 / description 1,405,604 / placesNearby 778,702 / amenities 636,389 / photoCaptions 458,144 (generatedDescription now 0).
- Scoring time (Node v26.9.0, same script style): first run 820 ms -> 314 ms; warm median 627 ms (min 614, p95 686) -> 5.7 ms (min 4.8, p95 10.0) with varied weights each run, 4.6 ms with identical weights. Machine unchanged only by assumption; browser time unmeasured.
- Parse/serialize: snapshot parse 42.5 ms -> 17.3 ms; photo-cache parse 7.8 ms -> 4.9 ms; snapshot stringify 27.4 ms -> 8.1 ms (smaller snapshot).
- Search: 'varanda' 16.2 ms current vs 2.8 ms prototype (1,398 hits of 5,133; 'academia' 1,787) -> HEAD uses WeakMap caches: first call 13.2 ms (builds caches), warm 1.8 ms for the whole filter+sort pass over 4,346 non-BSB rows, 1,980 'varanda' hits, 2,313 'academia' hits (different method: whole pass).
- Score breakdown mismatch: 4,974 of 5,133 records, omitted net adjustment -52.3..+10 -> 0 of 4,407 mismatches (same terms now inside the breakdown, range -52.3..+10).
- Inactive listings ranked: 15 -> 0 (56 inactive rows, 44 of them otherwise eligible).
- Elevator exclusions: 1,306 listings lacking elevator evidence (E2E) / 791 active rows triggering the rule, 20 with explicit text (TREE) -> 34 rows hasNoElevator (33 active; 16 via totalFloors <= 3, about 18 explicit text).
- Unknown furniture: 1,356 raw unknown values made unfurnished (E2E) / 878 of 975 (TREE) -> 996 of 1,095 raw-null rows classified UNFURNISHED and given +15; semi-furnished rows with raw true 237 -> 183.
- Rows with floorRange 0-3: report's '302 baseline records in ambiguous-range branches' -> 521 rows have floorRange {0,3} (different definition, not comparable).
- City comparison (cohort size / displayed monthly statistic): Brasilia 16 / R$4,309; Campinas 109 / R$4,265; BH 53 / R$5,133; RJ 64 / R$5,827; SP 228 / R$5,762 -> BSB 23 / 3,945; CP 118 / 4,312; BH 85 / 4,420; RJ 28 / 4,878; SP 220 / 4,910 (cohort definition also changed to a uniform one).
- Map pair checks: 28 passes, about 1.26 million pair checks for 300 points -> that algorithm no longer exists (single visited-set grouping pass).
- Polling cost: about 23 SELECTs and 58 file-write attempts per minute per open client -> still about 23 SELECTs/min (code-derived; TTL 2.5 s < poll intervals); the four mirror writes per preference GET are gone, replaced by one synchronous log append per request (about 23/min).
- Photo fallback budget about 49 s locally / 27 s without the browser fallback -> unchanged (6.5 s x2 + 7 s x2 + 22 s).
- Source sizes: portal about 6,700 lines, scoring over 3,200, QA over 1,000 (E2E) -> 7,132 / 4,017 / 1,292 lines.
- Test counts 24 / 25 / 31 / 33 passing across the reports -> 35 tests in 2 files at HEAD, all passing in my scratch vitest run; ESLint 17 warnings and tsc not re-run by me.
- README claim 'over 2,400 rental listings' (E2E) -> still in README.md:93 while the snapshot holds 4,407 rows.
