# Existing Tech Stack

- Runtime: Node.js required by README at 20.19+ or 22.12+; baseline ran on Node 22.16.0 according to existing QA documentation.
- Build: Vite 7.x with `@tailwindcss/vite` and Tailwind CSS 4.x.
- Client: Vanilla JavaScript ES modules; no React/Vue/Angular framework.
- Services: `@supabase/supabase-js` 2.x and local demo/mock adapters.
- Documents: `jspdf` 4.x plus browser download APIs.
- Tests: Node built-in test runner through `node --test scripts/*.test.mjs`.
- Database tooling: Supabase CLI dependency and SQL migrations.
- Runtime configuration: `VITE_APP_MODE`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

The existing stack only is recorded here. This artifact does not select a target stack or migration strategy.
