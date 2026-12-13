# Implementation Plan

This plan is evidence-led from the PART 01 audit. It preserves the current Vite/Vanilla JS/Supabase architecture unless a later technical finding proves a change necessary.

## Phase 1 — scope and baseline hardening

1. Freeze the verified baseline: `npm run check`, `npm test`, and `npm run build`.
2. Define the smallest recruiter demo journey: landing → free task → catalog/detail → demo checkout → individual workspace → assessment → report/portfolio/certificate.
3. Add or update documentation so actual migrations are separated from legacy proposed schema.
4. Keep a status entry after every phase; do not mark unverified live backend features as complete.

## Phase 2 — demo reliability and UX

1. Run the demo server and manually verify every primary route at desktop and mobile widths.
2. Fix only reproducible critical UX defects: dead buttons, route dead-ends, missing loading/error/empty states, unsafe rendering, and broken downloads.
3. Add focused regression tests for each fixed defect.
4. Capture screenshots only from the running application and demo data.

## Phase 3 — backend verification boundary

1. If a development Supabase project is authorized, apply migrations only there.
2. Seed synthetic catalog data using the existing seed script without exposing a service-role key.
3. Verify authentication, participant isolation, group membership, mentor assignment, admin authorization, storage policy, and submission constraints with separate test identities.
4. Record unavailable checks as `BLOCKED`, never as `VERIFIED`.

## Phase 4 — recruiter documentation

1. Rewrite README in English using only verified behavior and actual screenshots.
2. Add recruiter guide, case study, CV descriptions, demo script, and interview notes based on evidence.
3. Add deployment instructions and `.env.example` guidance; do not invent a live URL.

## Phase 5 — acceptance audit

1. Re-run build, automated tests, manual demo journey, screenshots, and security checks.
2. Produce `TEST_RESULTS.md` and `FINAL_ACCEPTANCE_REPORT.md`.
3. Use `FINAL_PROJECT_ACCEPTED_WITH_LIMITATIONS` unless live backend and screenshot/deployment evidence satisfy all mandatory criteria.

## Out of scope unless explicitly authorized

- Production Supabase access or migrations.
- Real payment gateway integration.
- Deployment to an existing Vercel/Supabase project.
- Replacing Vite, Vanilla JS, or the adapter architecture.
- Claiming user adoption, performance improvements, or personal contributions not evidenced by repository history.
