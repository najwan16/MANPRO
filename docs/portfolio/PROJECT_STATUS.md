# Project Status

**Last updated:** 2026-12-14  
**Latest regression verification:** `npm test` PASS (33/33), `npm run check` PASS, `npm run build` PASS with the existing approximately 912 kB chunk warning. A focused test now protects System Analyst catalog discoverability and its three embedded fallback tasks.  
**Documentation verification:** README now reflects the development Supabase workflow, enabled MVP catalog, seed command, and current verification limits.  
**Portfolio evidence:** captured content-cropped desktop screenshots of the home, explore, System Analyst detail, chat mentor, certificate, and Admin Studio question-builder views under `docs/portfolio/screenshots/`; README displays each at 720px (50% scale) without the unused viewport area on the right. The chat and Admin Studio images use the actual project page components with safe showcase fixture data; the Admin Studio image is at the Task 1 question-type picker stage; the certificate image uses safe demo completion data. Fixed Supabase catalog hydration so partial remote rows retain authored local metadata and no longer render missing duration or skills.

**Chat status:** `IMPLEMENTED` for demo and Supabase paths. Demo chat persists conversations in browser storage and broadcasts changes between tabs with `BroadcastChannel`/storage events; Supabase chat continues to use `mentoring_messages` Realtime subscriptions. The browser smoke check confirmed that a demo reply appears immediately in the active conversation.
**Current stage:** PART 04 — Backend Verification & MVP Hardening  
**Overall status:** `PART_04_IN_PROGRESS`

## Latest backend connectivity check — 2026-12-13

- `.env` contains `VITE_APP_MODE`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` with non-empty values.
- `.env` is ignored by Git and its secret values were not printed.
- Read-only request to Supabase Auth failed because the hostname could not be resolved.
- `nslookup` against both `1.1.1.1` and `8.8.8.8` returned `Non-existent domain`, which indicates the configured Supabase hostname/project reference is invalid, deleted, or no longer available—not merely a local DNS cache problem.
- Production build still passes; the remaining backend blocker is configuration/project availability.

## Supabase replacement project — 2026-12-13

- Local `.env` now targets the new development project `utstvpscjrfwthaudqsl`.
- Auth settings endpoint responded `HTTP 200`, confirming DNS, URL, and publishable-key connectivity.
- Catalog REST endpoint returned `HTTP 404` for `simulation_companies`; the new project is reachable but its schema has not been migrated yet.
- Local Supabase project reference was updated from the old project to the new project.
- `npm run build` passed and `npm test` passed with 32/32 tests.
- The first remote push exposed a migration ordering/idempotency defect: the task seed referenced `system-analyst` before its parent simulation existed, and the failed migration was recorded as applied.
- Fixed the original migration for fresh installations and added `202612130001_repair_system_analyst_catalog.sql` for the already-linked new project.
- `npx supabase db push --linked` completed successfully; `npx supabase migration list --linked` shows local and remote versions aligned through `202612130001`.
- Read-only REST verification now returns the new `system-analyst` simulation with `ready` status. The normalized System Analyst task rows are still empty; the app's existing canonical local task fallback remains active. Full catalog metadata can be seeded with the existing service-role-only seed script.
- Latest verification: Supabase Auth/catalog probes passed (`HTTP 200`), all linked migrations match, `npm run check` passed, `npm test` passed 32/32, and `npm run build` passed with the existing large-chunk warning.
- Runtime browser verification found and fixed a discoverability defect: System Analyst was present in Supabase but excluded from `ENABLED_SIMULATION_IDS`. It now appears in Explore as the third available simulation, while dashboard recommendation ordering remains regression-tested.
- After the fix, browser Explore showed 3 simulations, `npm run check` passed, `npm test` passed 32/32, and `npm run build` passed.

## Completed

- Read the repository structure, runtime configuration, source modules, tests, documentation, and Supabase migrations.
- Established baseline: `npm run check` PASS, `npm test` PASS (32/32), `npm run build` PASS with a chunk-size warning.
- Documented demo mode, Supabase mode, feature statuses, backend verification limits, and the main maintainability hotspot.
- Confirmed work is confined to the opened project copy. No production database or external repository was touched.
- Defined MVP problem, users, value proposition, business model, user journey, core/supporting features, and explicit limitations in `MVP_SCOPE.md`.
- Ran the Vite demo server and confirmed HTTP 200 responses for the application shell and primary source assets.
- Added an architecture diagram based on the actual adapter, page, domain, persistence, and database layers.

## Not yet completed

- MVP scope validation and scope document.
- Runtime browser/mobile validation and actual screenshots.
- Live Supabase Auth/PostgreSQL/RLS/storage verification.
- UX fixes, backend fixes, README rewrite, deployment readiness, and portfolio materials.

## Blockers requiring manual action

1. Optional: run the existing synthetic catalog seed with a local service-role environment variable to populate all catalog/task metadata. Do not provide service-role keys in chat or commit them.
2. A deployment target and explicit permission are required before any public deployment.
3. Browser/device access is required for reliable visual and responsive verification if automated browser tooling is unavailable.

## Latest linked Supabase verification — 2026-12-13

- `npx supabase migration list --linked` passed; all local and remote migrations match through `202612130001`.
- Read-only REST probes passed: Auth settings `HTTP 200`, `simulation_companies` returned 3 rows, and ready simulations returned 3 rows.
- `simulation_tasks` for `system-analyst` returned 0 normalized rows. The demo remains functional through the embedded local task fallback; complete normalized metadata still requires the local service-role seed procedure.

### Safe local seed procedure

The repository now exposes `npm run seed:supabase`. Run it only from a development shell after setting `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` locally. Do not place the service-role key in `.env`, source files, chat, or Git. Clear the temporary environment variables after the command finishes.

After adding the command, `npm test` passed 33/33, `npm run check` passed, and `npm run build` passed with the existing large-chunk warning.

Environment hardening check: the client uses only `VITE_SUPABASE_ANON_KEY`; the seed script requires a separately supplied `SUPABASE_SERVICE_ROLE_KEY`, and no tracked service-role secret pattern was found.

## Next action

Proceed to PART 04 with backend/database/security documentation and, only if a dedicated development Supabase project is authorized, live role/RLS/storage verification. The current live backend status remains `PARTIAL`.
