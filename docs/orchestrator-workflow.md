# Orchestrator Workflow

## Purpose

This document defines how Codex agents should coordinate Version 1 implementation.

Do not start backend or frontend implementation until the user explicitly says to start the work.

The implementation must follow these source documents:

1. `AGENTS.md`
2. `docs/version-1-requirements.md`
3. `docs/version-1-api-plan.md`
4. `docs/orchestrator-workflow.md`

The API plan is the contract bridge between backend and frontend work.

## Coordination Model

Use a main orchestrator with phase-specific orchestrators.

```text
Main Orchestrator
|
|-- Phase 1 Backend Orchestrator
|   |-- Database/schema agent
|   |-- API/routes agent
|   |-- Dashboard/search agent
|   `-- Backend verification agent
|
|-- Phase 2 Frontend Orchestrator
|   |-- App shell/navigation agent
|   |-- Shared UI agent
|   |-- Dashboard screen agent
|   |-- Companies/people screens agent
|   |-- Follow-ups/opportunities screens agent
|   `-- Frontend verification agent
|
`-- Phase 3 Connector Orchestrator
    |-- API client integration agent
    |-- Forms/actions connection agent
    |-- Contract mismatch repair agent
    `-- End-to-end verification agent
```

## Main Orchestrator Responsibilities

The main orchestrator owns sequencing and final acceptance.

Responsibilities:

1. Read all required project documents.
2. Confirm the working tree is clean before large implementation work begins.
3. Start Phase 1 and Phase 2 in parallel only after the user gives explicit approval to start coding.
4. Ensure both phase orchestrators use `docs/version-1-api-plan.md` as the shared contract.
5. Wait for Phase 1 and Phase 2 to return `accepted`.
6. Start Phase 3 only after both Phase 1 and Phase 2 are accepted.
7. Verify the final local workflow.
8. Commit meaningful milestones.

## Phase 1 Backend Orchestrator

Phase 1 builds the real backend foundation.

Use:

- `backend/`
- `backend/prisma/schema.prisma`
- `docs/version-1-api-plan.md`

Backend work may be split across sub-agents, but the backend orchestrator must keep the implementation consistent.

Responsibilities:

1. Expand Prisma models for the V1 CRM entities.
2. Create and apply migrations.
3. Add Prisma client setup.
4. Build simple Express app structure.
5. Add Zod validation.
6. Build REST endpoints from the API plan.
7. Add seed data for local development.
8. Verify backend build and selected API responses.

Return status:

- `accepted` only when backend build passes, migrations apply, and the API shape matches the plan.
- `needs-work` when routes, data shape, migrations, or build checks are incomplete.

## Phase 2 Frontend Orchestrator

Phase 2 builds the frontend using mock data that matches the API plan.

Use:

- `frontend/`
- `docs/version-1-api-plan.md`
- `docs/version-1-requirements.md`

Frontend work may be split across screen-focused sub-agents.

Responsibilities:

1. Build app shell and navigation.
2. Build shared UI components.
3. Build Dashboard with mock API-shaped data.
4. Build Companies views with mock API-shaped data.
5. Build People views with mock API-shaped data.
6. Build Follow-ups views with mock API-shaped data.
7. Build Opportunities views with mock API-shaped data.
8. Build Activity and Search basics.
9. Verify responsive UI and frontend build.

Return status:

- `accepted` only when all main screens exist, mock data follows the API plan, and frontend build passes.
- `needs-work` when screens, contract shape, responsive behavior, or build checks are incomplete.

## Phase 3 Connector Orchestrator

Phase 3 starts only after Phase 1 and Phase 2 both return `accepted`.

Phase 3 connects the frontend to the real backend.

Responsibilities:

1. Add frontend API client functions.
2. Replace mock data with real API calls.
3. Connect create/edit/archive forms.
4. Connect interaction logging.
5. Connect follow-up complete, reschedule, and cancel actions.
6. Connect dashboard to real follow-up, activity, and opportunity data.
7. Repair any API contract mismatch found during integration.
8. Verify the local workflow end to end.

Return status:

- `accepted` only when the local CRM workflow works end to end.
- `needs-work` when data does not flow correctly between frontend, backend, and database.

## Acceptance Workflow

The main orchestrator should use this state flow:

```text
planned
-> phase_1_running + phase_2_running
-> phase_1_accepted + phase_2_accepted
-> phase_3_running
-> version_1_local_workflow_accepted
```

Phase 3 must not start early.

## Shared Contract Rules

- Backend and frontend must both follow `docs/version-1-api-plan.md`.
- If the API contract needs to change, update the plan document first or in the same commit.
- Mock frontend data must match planned backend response shapes.
- Backend response names should stay stable during Phase 1.
- Connector work should fix mismatches explicitly, not hide them with confusing adapters.

## Simplicity Rules

- Keep this a simple personal CRM.
- Do not add enterprise architecture.
- Do not add CI unless explicitly requested.
- Do not add authentication unless explicitly requested.
- Do not add teams, roles, subscriptions, external integrations, or background jobs.
- Prefer clear folders, readable code, and direct REST APIs.
- Prefer useful local workflow over abstract perfection.

## Current Instruction

The user has requested this workflow to be stored before implementation starts.

Do not begin Phase 1, Phase 2, or Phase 3 coding until the user explicitly says to start.
