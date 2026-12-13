# Project Structure

## Classification

Fullstack-shaped frontend SPA: the checked-in application is a Vite client with a local demo persistence layer and an optional Supabase/PostgreSQL integration. It is not a monorepo and has no server application in this repository.

## Entry points

- `index.html`: browser document shell.
- `src/main.js`: client composition root, hash router, render orchestration, event delegation, and runtime refresh.
- `package.json`: Vite commands, checks, and Node test command.
- `supabase/config.toml`: local Supabase CLI configuration.
- `scripts/dev-server.mjs`: lightweight static/demo server helper.

## Layers

| Layer | Location | Responsibility |
|---|---|---|
| Presentation | `src/pages/`, `src/components/`, `src/styles.css` | HTML rendering, forms, navigation, UI feedback. |
| Application orchestration | `src/main.js` | Routes, page loading, event actions, role gates, refresh/realtime coordination. |
| Domain/data | `src/data/`, `src/assessment/` | Catalog, tasks, project rules, scoring, completion and certificate rules. |
| Service/data access | `src/services/` | Demo adapter, Supabase adapter, groups, submission facade, auth facade. |
| Persistence/utilities | `src/utils/` | localStorage state, form parsing, escaping, downloads, PDF generation. |
| Database | `supabase/migrations/` | PostgreSQL tables, RLS policies, security-definer RPCs, storage policies, triggers. |
| Verification | `scripts/*.test.mjs`, `scripts/check.mjs` | Node tests and static workflow checks. |

## Functional domains

Authentication/profile, simulation discovery, free task, individual simulation, group simulation, assessment/progress/report, portfolio/certificate, mentoring/chat, admin studio, workshop delivery, and demo persistence.
