# Architecture Index

This index is not the full contract. Do not implement from this file alone; follow the artifact paths below.

## Global artifacts

- `unit_graph.yaml`: route-level unit boundaries, source anchors, dependencies, and shared references.
- `migration_boundary.yaml`: current phased scope; PART 01 has no authorized rewrite targets.
- `wire_contracts.yaml`: demo storage and Supabase client contracts.
- `shared_modules.yaml`: shared composition root, browser state, and service facade; filter by `used_by_units`.
- `cross_unit_state.yaml`: session/state flows; verify live Supabase rows at runtime where noted.
- `project-structure.md`, `tech-stack.md`, `data-model.md`: global planning views of the existing implementation.

## Implementation Guide

### Unit: auth-public

- external trigger: `#/auth`, `#/register`, logout, session bootstrap.
- must read: `units/auth-public/behavior.yaml`, `units/auth-public/bindings.yaml`, and `units/auth-public/unit_decomposition.yaml`.
- filter global rows: `shared_modules.used_by_units` contains `auth-public`; cross-unit flows with writer/reader `auth-public`.
- before DONE report: preserve identity/session branches, state persistence, and check/test/runtime evidence.

### Unit: discovery-participant

- external trigger: `#/home`, `#/explore`, `#/detail/:id`, `#/free`, `#/dashboard`, `#/progress`.
- must read: `units/discovery-participant/behavior.yaml`, `units/discovery-participant/bindings.yaml`, and `units/discovery-participant/unit_decomposition.yaml`.
- filter global rows: shared modules used by this unit and global contracts for demo state.
- before DONE report: catalog/detail/free-task behavior and access gates verified.

### Unit: individual-workflow

- external trigger: `#/checkout/:id`, `#/welcome`, `#/workspace/:id`, `#/report/:id`, `#/portfolio/:id`, `#/certificate/:id`.
- must read: `units/individual-workflow/behavior.yaml`, `units/individual-workflow/bindings.yaml`, and `units/individual-workflow/unit_decomposition.yaml`.
- filter global rows: service facade and browser state; preserve assessment/progress/report side effects.
- before DONE report: end-to-end submission, assessment, report, portfolio, and eligibility evidence.

### Unit: group-collaboration

- external trigger: `#/group/:id`, group actions, shared artifacts.
- must read: `units/group-collaboration/behavior.yaml`, `units/group-collaboration/bindings.yaml`, and `units/group-collaboration/unit_decomposition.yaml`.
- filter global rows: service facade, browser state, group migrations, and state flows touching this unit.
- before DONE report: invitation, role capacity, empty-role, artifact sharing, and access evidence.

### Unit: mentoring

- external trigger: `#/mentoring`, `#/mentor`, `#/chat`, `#/mentor-reviews`, `#/schedule`, `#/mentor-schedule`.
- must read: `units/mentoring/behavior.yaml`, `units/mentoring/bindings.yaml`, and `units/mentoring/unit_decomposition.yaml`.
- filter global rows: service facade and Supabase auth state; review RLS/RPC migrations separately.
- before DONE report: assignment scope, review, messaging, and live backend evidence or explicit BLOCKED result.

### Unit: admin-operations

- external trigger: `#/admin`, `#/admin-mentors`, `#/admin-workshops`, `#/admin-chat`.
- must read: `units/admin-operations/behavior.yaml`, `units/admin-operations/bindings.yaml`, and `units/admin-operations/unit_decomposition.yaml`.
- filter global rows: service facade and admin migration/RPC rows.
- before DONE report: admin data mutation, role gate, and backend authorization evidence.
