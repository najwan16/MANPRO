# SI Magang MVP Scope

**Scope status:** `PART_02_COMPLETED`  
**Scope basis:** existing implementation, passing automated tests, and existing product documentation.

## Problem statement

Students can lack a safe, structured opportunity to try realistic internship work, understand their gaps, and improve a concrete work artifact before applying for an internship.

## Target user

Primary user: an Information Systems or Informatics student exploring junior workplace roles, initially System Analyst and selected related simulations. Mentors and administrators support delivery; partner institutions remain external and do not receive application accounts in the current MVP.

## Value proposition

“Try a workplace task, receive understandable rubric feedback, revise the work, and keep evidence of practice.” The differentiator being tested is the combination of structured work simulation, feedback, revision evidence, and a portfolio artifact—not a claim of exclusive market uniqueness.

## Business model

- Free: one mini workplace task with deterministic scoring and feedback.
- Demo paid unit: one simulation case with connected tasks, rubric, revision, report, and portfolio export. Checkout is simulated and does not represent revenue.
- Workshop path: registration, batch, schedule, attendance, mentoring, and partner report workflows exist in the code/migrations but require live backend verification.
- Current price values are hypotheses only and must not be presented as validated revenue.

## Recruiter/demo user journey

```mermaid
flowchart LR
  A[Landing] --> B[Free mini task]
  B --> C[Score and feedback]
  C --> D[Explore catalog]
  D --> E[Simulation detail]
  E --> F[Demo checkout]
  F --> G[Workspace]
  G --> H[Submit structured task]
  H --> I[Rubric assessment]
  I --> J[Feedback and revision]
  J --> K[Progress and report]
  K --> L[Portfolio artifact]
  K --> M[Demo completion certificate]
```

## Core MVP features

1. Public landing and simulation discovery.
2. Free mini workplace task with honest deterministic result.
3. Demo registration/sign-in and isolated browser demo state.
4. Demo checkout/entitlement without real payment.
5. Individual simulation workspace with drafts, submissions, assessment, feedback, progress, report, and portfolio.
6. Conditional demo completion certificate after configured completion/score requirements.
7. Group simulation foundations: invite code, roles, capacity, role-scoped tasks, shared artifacts, and progress.
8. Mentor/admin surfaces and Supabase migrations as an implementation path, subject to live verification.

## Supporting features

- Profile and preferences.
- Markdown/PDF exports.
- Workshop batches, scheduling, attendance, chat, mentoring, manual reviews, and admin catalog authoring.
- Responsive design system and explicit empty/error states.

## MVP limitations

- Demo assessment is deterministic and client-side; it is not AI, professional certification, or proof of job performance.
- Checkout is simulated; no payment gateway or revenue is verified.
- Supabase integration is implemented in source/migrations but not live-verified in this workspace because credentials/project access are unavailable.
- No verified public deployment URL or actual screenshot set exists at this stage.
- Partner institutions are external; institution accounts, ATS, job placement, and job offers are out of scope.

## Scope guardrails

Prioritize a complete, demonstrable individual path and one group demonstration over adding new features. Do not add real payments, public certificate verification, AI scoring, employer dashboards, or unrelated learning features until the current core path is stable and evidenced.
