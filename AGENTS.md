# AGENTS.md — SiMagang MVP

## Project rules

- Work only in this project copy. Do not modify the original MANPRO repository.
- Do not access or migrate a production database. Use a dedicated development/demo environment.
- Never commit Supabase service-role keys, passwords, API keys, personal data, or real payment credentials.
- Preserve the current product concept and working demo behavior unless a change is explicitly justified and regression-tested.
- Treat `docs/portfolio/PROJECT_STATUS.md` as the continuation checkpoint between sessions.
- Use evidence-based statuses. `IMPLEMENTED` is not the same as `VERIFIED`.
- Do not describe deterministic client-side rubric scoring as AI or machine learning.
- Do not claim a live URL, user metrics, coverage, security properties, or personal contributions without repository evidence.

## Local commands

```bash
npm install
npm run check
npm test
npm run build
npm run demo
```

## Architecture conventions

- Entry point and hash routing: `src/main.js`.
- Page rendering: `src/pages/`.
- Shared UI: `src/components/`.
- Domain/catalog data: `src/data/`.
- Assessment logic: `src/assessment/`.
- Service boundary: `src/services/`.
- Browser persistence/demo state: `src/utils/storage.js`.
- Supabase migrations: `supabase/migrations/`.

When editing behavior, update focused automated tests and the relevant documentation. Avoid broad refactors of `src/main.js` until route behavior has regression coverage.

## Verification policy

Before declaring a stage complete, record commands, actual results, evidence paths, remaining issues, and manual actions in `docs/portfolio/PROJECT_STATUS.md`. Live Supabase and deployment checks require explicit non-production access and must be run separately from the demo baseline.

## Supabase commands

```bash
npx supabase logout
npx supabase login
npx supabase projects list
```
