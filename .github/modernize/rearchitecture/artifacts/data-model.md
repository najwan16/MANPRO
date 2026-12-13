# Existing Data Model

## Migration-backed entity groups

- Catalog: simulation companies, simulations, simulation tasks.
- Participant state: simulation entitlements, attempts, submissions, user app state.
- Groups: project groups, group members, group shared artifacts.
- Mentoring: mentor profiles, mentor assignments, mentoring requests, mentoring messages.
- Reviews/storage: submission review fields and Supabase Storage object policies.
- Workshops: workshop batches, registrations, sessions, attendance, partner reports.
- Administration: admin users and admin-only RPCs.

The actual deployable shape is defined by the ordered SQL files under `supabase/migrations/`; the older proposed schema in `docs/DATABASE_SCHEMA.md` is not treated as the current schema. No redesign is made by this analysis.

## State boundary

Demo mode stores a synchronous aggregate snapshot under `simagang:v3:demo` in browser localStorage. Supabase mode uses authenticated user state, catalog rows, RPCs, and persisted attempt/submission data. This dual-mode boundary is a key runtime contract to verify in later stages.
