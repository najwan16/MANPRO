# Decision Log

| Date | Decision | Reason / evidence | Consequence |
|---|---|---|---|
| 2026-12-13 | Preserve Vite + Vanilla JS + adapter architecture | Existing production build passes and the project already separates demo and Supabase adapters. | Improvements remain incremental; no framework rewrite. |
| 2026-12-13 | Treat demo mode as the currently verified product path | 32 automated tests pass against demo behavior; Supabase project access was not available. | Live backend claims remain `PARTIAL` until verified. |
| 2026-12-13 | Keep checkout as simulation only | README/source explicitly state no real payment gateway. | Do not add payment claims or production payment code in MVP hardening. |
| 2026-12-13 | Treat deterministic client-side scoring as assessment, not AI | Rubric engine is local deterministic JavaScript. | Documentation must avoid AI/ML claims. |
| 2026-12-13 | Keep legacy proposed schema labelled as legacy | `docs/DATABASE_SCHEMA.md` includes both deployable migrations and an older proposed model. | Later database docs must clearly identify migration-backed entities. |
| 2026-12-13 | Do not claim screenshots or live URL until evidence exists | No screenshot inventory or verified deployment URL was found during audit. | PART 12 and PART 14 remain incomplete. |
