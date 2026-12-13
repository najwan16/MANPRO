# Feature Inventory

Statuses use the requested vocabulary: `VERIFIED`, `IMPLEMENTED`, `PARTIAL`, `BROKEN`, `MISSING`, and `NOT_APPLICABLE`.

| Domain | Feature | Status | Evidence |
|---|---|---|---|
| Discovery | Home/landing page | VERIFIED | Route and UI smoke tests. |
| Discovery | Catalog, search, filters | VERIFIED | Catalog rendering and filtering code/tests. |
| Discovery | Simulation detail and preview | VERIFIED | Detail/free route code and route tests. |
| Participant | Demo registration/sign-in | VERIFIED | `scripts/flow.test.mjs`. |
| Participant | Profile/preferences | VERIFIED | Profile persistence test. |
| Participant | Demo checkout/entitlement | VERIFIED | Scoped entitlement test. |
| Participant | Individual workspace | VERIFIED | Workflow and authored-stage tests. |
| Participant | Draft persistence | VERIFIED | Draft/logout test. |
| Participant | Multiple-choice/select/short-answer/structured tasks | IMPLEMENTED | Task definitions and renderer tests; full browser verification pending. |
| Participant | File submission | PARTIAL | Supabase storage/review code exists; live storage test pending. |
| Participant | Assessment and feedback | VERIFIED | Rubric and workflow tests. |
| Participant | Revision/V1-V2 | IMPLEMENTED | Immutable snapshot tests; visual flow pending. |
| Participant | Progress/report | VERIFIED | Report/progress tests. |
| Participant | Portfolio artifact/download | IMPLEMENTED | Formatter/download code; browser download evidence pending. |
| Participant | Completion certificate | IMPLEMENTED | Threshold/completion tests; certificate is demo-only. |
| Collaboration | Group creation/join/invite code | IMPLEMENTED | Group adapter and group tests. |
| Collaboration | Role capacity and empty roles | VERIFIED | Group business-rule tests. |
| Collaboration | Shared artifacts | VERIFIED | Share/unshare test. |
| Collaboration | Group progress | IMPLEMENTED | Data/model and UI exist; full browser journey pending. |
| Mentoring | Participant/mentor workspace | IMPLEMENTED | Pages, adapter methods, migrations/RPCs. |
| Mentoring | Mentor review/manual assessment | IMPLEMENTED | Review pages/migrations; live access unverified. |
| Mentoring | Mentor chat/realtime | IMPLEMENTED | Adapter/realtime code and migrations; live unverified. |
| Admin | Company/simulation/task builder | VERIFIED | Admin builder tests. |
| Admin | Mentor assignment | IMPLEMENTED | Admin mentor pages and RPC migrations; live unverified. |
| Admin | Workshop/batch scheduling | IMPLEMENTED | Pages/migrations; live unverified. |
| Backend | Supabase client/configuration | PARTIAL | Adapter exists; credentials/project unavailable. |
| Backend | PostgreSQL schema/migrations | IMPLEMENTED | 40 migration files; not applied/verified in this audit. |
| Backend | RLS and role authorization | PARTIAL | Policies/RPCs present; no two-user live test. |
| Backend | Storage authorization | PARTIAL | Policies present; no live bucket test. |
| Product | Demo-only checkout | VERIFIED | No payment gateway integration claimed. |
| Quality | Static check | VERIFIED | `npm run check` passed. |
| Quality | Automated tests | VERIFIED | 32/32 passed. |
| Quality | Production build | VERIFIED | Build passed with chunk-size warning. |
| Quality | Browser E2E/mobile validation | MISSING | Not executed in PART 01. |
| Portfolio | Actual screenshots | MISSING | `docs/screenshots/` not yet created. |
| Portfolio | English recruiter README | PARTIAL | Existing README is primarily Indonesian. |
| Deployment | Verified public live demo | MISSING | No URL found or claimed. |
