# Version 1 API and Delivery Plan

## Planning Goal

Build a simple local CRM that supports the daily sales workflow without enterprise complexity.

The product should stay focused on:

```text
Who needs attention today, and what action should be taken?
```

This document converts `docs/version-1-requirements.md` into a practical API contract and phased delivery plan.

## Version 1 Scope

Version 1 should include:

- Dashboard with today's actions, overdue actions, upcoming actions, recent activity, and simple opportunity summary
- Company management
- People/contact management
- Interaction logging
- Follow-up tracking
- Opportunity tracking
- Simple global search

Version 1 should not include:

- Team users
- Complex permissions
- Email sync
- WhatsApp Business API integration
- Calendar sync
- Advanced analytics
- Subscription logic
- Heavy workflow automation

## Core Data Model

### Company

Represents a target account or customer organization.

Fields:

- `id`
- `name`
- `website`
- `industry`
- `location`
- `notes`
- `isArchived`
- `createdAt`
- `updatedAt`

Relationships:

- Has many people
- Has many interactions
- Has many follow-ups
- Has many opportunities

### Person

Represents an individual contact inside a company.

Fields:

- `id`
- `companyId`
- `name`
- `designation`
- `department`
- `phone`
- `whatsapp`
- `email`
- `linkedin`
- `decisionLevel`
- `contactStatus`
- `notes`
- `isArchived`
- `createdAt`
- `updatedAt`

Decision levels:

- `decision_maker`
- `influencer`
- `user`
- `procurement`
- `unknown`

Contact statuses:

- `new`
- `contacted`
- `connected`
- `interested`
- `demo_scheduled`
- `proposal_sent`
- `negotiation`
- `not_interested`

### Interaction

Represents communication history.

Fields:

- `id`
- `companyId`
- `personId`
- `date`
- `type`
- `subject`
- `notes`
- `outcome`
- `createdAt`
- `updatedAt`

Interaction types:

- `phone_call`
- `whatsapp`
- `email`
- `linkedin`
- `meeting`
- `other`

### FollowUp

Represents the next action needed.

Fields:

- `id`
- `companyId`
- `personId`
- `interactionId`
- `actionRequired`
- `dueDate`
- `priority`
- `status`
- `notes`
- `completedAt`
- `createdAt`
- `updatedAt`

Priorities:

- `low`
- `medium`
- `high`
- `urgent`

Statuses:

- `pending`
- `completed`
- `cancelled`

### Opportunity

Represents a sales opportunity or deal.

Fields:

- `id`
- `companyId`
- `mainPersonId`
- `productService`
- `dealValue`
- `currency`
- `stage`
- `probability`
- `expectedCloseDate`
- `notes`
- `status`
- `createdAt`
- `updatedAt`

Stages:

- `lead`
- `qualified`
- `contacted`
- `interested`
- `demo`
- `proposal`
- `negotiation`
- `won`
- `lost`

## API Design

Base path:

```text
/api
```

### Health

- `GET /health`

### Dashboard

- `GET /api/dashboard`

Returns one payload for the main screen:

- `todaysActions`
- `overdueActions`
- `upcomingActions`
- `recentActivity`
- `opportunitySummary`

This keeps the frontend dashboard fast and simple.

### Companies

- `GET /api/companies`
- `POST /api/companies`
- `GET /api/companies/:id`
- `PATCH /api/companies/:id`
- `PATCH /api/companies/:id/archive`

Query parameters for list:

- `search`
- `industry`
- `location`
- `includeArchived`

Company detail should include:

- Company information
- People
- Recent interactions
- Follow-ups
- Opportunities

### People

- `GET /api/people`
- `POST /api/people`
- `GET /api/people/:id`
- `PATCH /api/people/:id`
- `PATCH /api/people/:id/archive`

Query parameters for list:

- `search`
- `companyId`
- `decisionLevel`
- `contactStatus`
- `includeArchived`

Person detail should include:

- Contact information
- Company summary
- Interaction timeline
- Pending follow-ups
- Opportunities connected to the person

### Interactions

- `GET /api/interactions`
- `POST /api/interactions`
- `GET /api/interactions/:id`
- `PATCH /api/interactions/:id`
- `DELETE /api/interactions/:id`

Query parameters for list:

- `companyId`
- `personId`
- `type`
- `from`
- `to`

When creating an interaction, the request may optionally include a `nextFollowUp` object so the user can log communication and create the next action in one step.

### Follow-Ups

- `GET /api/follow-ups`
- `POST /api/follow-ups`
- `GET /api/follow-ups/:id`
- `PATCH /api/follow-ups/:id`
- `PATCH /api/follow-ups/:id/complete`
- `PATCH /api/follow-ups/:id/reschedule`
- `PATCH /api/follow-ups/:id/cancel`

Query parameters for list:

- `view`: `today`, `overdue`, `upcoming`, `completed`, `all`
- `priority`
- `companyId`
- `personId`

This is a critical API area because the dashboard depends on it.

### Opportunities

- `GET /api/opportunities`
- `POST /api/opportunities`
- `GET /api/opportunities/:id`
- `PATCH /api/opportunities/:id`
- `PATCH /api/opportunities/:id/stage`
- `PATCH /api/opportunities/:id/archive`

Query parameters for list:

- `search`
- `companyId`
- `stage`
- `status`

### Activity

- `GET /api/activity`

Query parameters:

- `companyId`
- `personId`
- `type`
- `from`
- `to`

Activity can be implemented as a read model built from created/updated company, person, interaction, follow-up, and opportunity events.

For Version 1, keep this simple:

- Create activity records manually inside service functions when important actions happen.
- Do not build a complex event system.

### Search

- `GET /api/search?q=<term>`

Search across:

- Company name
- Industry
- Location
- Person name
- Designation
- Email
- Phone

Return grouped results:

- `companies`
- `people`

## Suggested Backend Folder Shape

```text
backend/src/
|-- server.ts
|-- app.ts
|-- db.ts
|-- modules/
|   |-- companies/
|   |-- people/
|   |-- interactions/
|   |-- follow-ups/
|   |-- opportunities/
|   |-- dashboard/
|   |-- activity/
|   `-- search/
`-- shared/
    |-- async-handler.ts
    |-- errors.ts
    `-- validation.ts
```

Keep each module simple:

```text
routes.ts
schemas.ts
service.ts
```

Avoid extra layers unless they clearly reduce repetition.

## Suggested Frontend Folder Shape

```text
frontend/src/
|-- App.tsx
|-- main.tsx
|-- styles.css
|-- app/
|   |-- routes.tsx
|   `-- layout.tsx
|-- components/
|   |-- ui/
|   `-- layout/
|-- features/
|   |-- dashboard/
|   |-- companies/
|   |-- people/
|   |-- follow-ups/
|   |-- opportunities/
|   |-- activity/
|   `-- search/
`-- lib/
    |-- api.ts
    |-- format.ts
    `-- types.ts
```

Use feature folders so frontend agents can work independently by screen.

## Parallel Work Plan

### Phase 1: Backend Foundation

Backend agent responsibilities:

1. Expand Prisma schema for Company, Person, Interaction, FollowUp, Opportunity, and Activity.
2. Create and apply migration.
3. Add Prisma client setup.
4. Add shared Express app setup, error handling, and validation helpers.
5. Build CRUD APIs for companies and people first.
6. Build interaction and follow-up APIs.
7. Build opportunity API.
8. Build dashboard, activity, and search read APIs.
9. Add basic seed data for local development.
10. Run backend build and verify API responses.

Backend completion definition:

- `pnpm --filter backend build` passes
- Database migration applies cleanly
- Core endpoints return useful JSON
- Dashboard endpoint returns all required dashboard sections

### Phase 2: Frontend Foundation

Frontend agent responsibilities can start in parallel using this API plan and mock data.

1. Create app shell with navigation:
   - Dashboard
   - Companies
   - People
   - Follow-ups
   - Opportunities
   - Activity
2. Build shared layout, buttons, status badges, empty states, and forms.
3. Build Dashboard screen using mock data matching `GET /api/dashboard`.
4. Build Companies list/detail screens using mock data.
5. Build People list/detail screens using mock data.
6. Build Follow-ups views:
   - Today
   - Overdue
   - Upcoming
   - Completed
7. Build Opportunities list/detail basics.
8. Build Activity list.
9. Build simple global search UI.
10. Run frontend build.

Frontend completion definition:

- `pnpm --filter frontend build` passes
- All main navigation screens exist
- UI is responsive
- Empty states are present
- Mock data shape matches the API plan

### Phase 3: Connector Pass

Connector agent responsibilities:

1. Replace frontend mock data with real API calls.
2. Add API client functions in `frontend/src/lib/api.ts`.
3. Connect dashboard to `GET /api/dashboard`.
4. Connect lists and forms module by module.
5. Verify create/edit/archive flows.
6. Verify interaction creation with optional next follow-up.
7. Verify follow-up complete/reschedule/cancel actions.
8. Fix mismatches between API payloads and frontend expectations.

Connector completion definition:

- Backend and frontend run together locally
- New company can be created from the UI
- New person can be created for a company
- Interaction can be recorded
- Follow-up can be created and completed
- Dashboard reflects follow-up state

## Recommended Build Order

Use this order to keep progress visible:

1. Backend data model and seed data
2. Frontend app shell and dashboard with mock data
3. Companies API and UI
4. People API and UI
5. Follow-ups API and UI
6. Interactions API and UI
7. Opportunities API and UI
8. Dashboard real API connection
9. Search and activity
10. Polish and local usability pass

## Keep It Simple Rules

- Do not add authentication in the first build unless explicitly requested.
- Do not add role-based permissions.
- Do not introduce state management libraries unless React state becomes painful.
- Do not add CI yet.
- Do not add background jobs.
- Do not add external integrations.
- Prefer simple REST endpoints over abstraction-heavy API patterns.
- Prefer straightforward pages and forms over configurable builders.

## First Implementation Milestone

The first real coding milestone should be:

```text
Local CRM skeleton with real database models, seed data, app navigation, and dashboard mock cards.
```

That milestone allows backend and frontend to move in parallel while staying connected to the same product goal.

## Extension Notes: Facilities, Account Hierarchy, Communication, and Recovery

These additions support real industrial account structure while staying inside the simple personal CRM model.

### Company Facilities

A company may have many facilities or plants. Each facility tracks:

- `id`
- `companyId`
- `name`
- `location`
- `implementationStatus`: `not_started`, `planned`, `pilot`, `implemented`, `on_hold`
- `notes`
- `createdAt`
- `updatedAt`

Company detail responses include `facilities`.

Endpoints:

- `POST /api/companies/:id/facilities`
- `PATCH /api/companies/:id/facilities/:facilityId`

### Company Hierarchy

A company may have a `parentCompanyId`, allowing sub-companies, subsidiaries, and business units to be grouped under a parent account.

Company detail responses include:

- `parentCompany`
- `childCompanies`

Endpoint:

- `POST /api/companies/:id/sub-companies`

### Archive Recovery

Archived companies and people remain retained. Lists can include archived records with `includeArchived=true`, and archived records can be restored.

Endpoints:

- `PATCH /api/companies/:id/restore`
- `PATCH /api/people/:id/restore`

### Communication Readiness

V1 supports contact quick actions and local communication preferences:

- Contact detail quick actions: phone, WhatsApp, email, LinkedIn
- Settings screen: email identity, WhatsApp sender number, Telegram username, phone update preferences

Real automated WhatsApp Business, Telegram bot, and email-provider sending should be implemented in a future connector pass after provider credentials, webhook URLs, and delivery rules are confirmed.

## Daily Workflow Update

- Follow-up due dates retain full ISO timestamps. Forms accept local date and time and send UTC; lists display local time.
- Dashboard actions are available for overdue, today, and upcoming tasks. Activity logging is also available without an existing task.
- Interaction creation accepts optional `completeFollowUpId`. It validates that the pending task matches the company/contact, then saves the interaction, completion, next follow-up, and audit entries in one transaction. A stale completion returns HTTP 409 without creating a duplicate interaction.
- Activity results include interaction context for conversation notes, outcome, and the actual occurrence time. The activity page no longer silently truncates history to 50 entries.
- Rescheduling clears a previous completion timestamp and records the date change.

### Excel Import

`POST /api/imports` accepts `{ rows, preview }`. Rows contain `company` (required), `name`, `email`, `phone`, `designation`, `industry`, `location`, and `notes`.

The Import Excel page downloads a text-formatted .xlsx template and accepts up to 500 rows / 5 MB. It validates required company names, emails, duplicate headers, and formulas before previewing. Company names match case-insensitively; contacts are skipped when name, email, or phone matches within a company. Existing records are not overwritten. Ambiguous company names and archived companies block the import with a row-specific error. A commit is transactional and serialized against other imports; preview writes no records.

### Verification

Run `pnpm build`, then `node scripts/verify-daily-workflow.mjs` with Playwright available (or `PLAYWRIGHT_MODULE` pointing to its package). The script starts an ephemeral local server, tests API and browser workflows against temporary CRM records, verifies workbook import/template downloads and responsive layouts, then deletes only its own test records. Screenshots are stored in ignored `artifacts/`.

## Extension Notes: Prospect Queue

Prospect imports are now intentionally separated from active CRM work.

### Prospect Queue Purpose

Use the prospect queue for large raw lists, such as 1000 companies from an external source. Queue rows are not treated as fully worked CRM records until the user selects a row and enriches it with contact details, interaction notes, outcome, and optional next action.

Statuses:

- `queued`: imported and waiting to be worked
- `working`: currently being researched or called
- `contacted`: worked and contact attempt recorded
- `converted`: promoted into active CRM company/contact work
- `skipped`: intentionally ignored for now

Endpoints:

- `POST /api/imports` with `preview=true`: validates an Excel-parsed row set before saving
- `POST /api/imports` with `preview=false`: adds rows to the prospect queue
- `GET /api/imports/queue`: lists queue items with optional `status` and `search`
- `PATCH /api/imports/queue/:id/work`: enriches a prospect row, creates or links the CRM company/contact, optionally logs an interaction and next follow-up, and updates queue status

This preserves the simple CRM distinction between raw data and accounts the seller has actively worked.

Saving any prospect work status except `skipped` creates or updates its CRM company and, when a contact name exists, its Person record. A complete next action creates a linked follow-up. `skipped` rows without a next action stay in the queue unless explicitly promoted with `promoteToCrm=true`.

Saving work on a selected prospect also moves it into CRM. Promoted rows retain their queue record for productivity history but are excluded from active prospect lists, workbench batches, queue counts, and import history's "still in queue" count. Repeating the work request for a promoted row returns HTTP 409. Prospect productivity continues to include completed work.

People and prospect queue items retain a primary `phone` for existing integrations and also expose `phoneNumbers` for up to 10 numbers. The first number is the primary call/WhatsApp number; all numbers remain editable from the prospect and People forms.

## Extension Notes: Real Communication Providers

Communication provider support is implemented as a local-first connector layer with message history. Provider credentials are read only from backend environment variables and are never stored in browser localStorage.

### Provider Status

- `GET /api/communications/status`

Returns whether live sending is enabled and whether WhatsApp Cloud API, Telegram Bot API, and SMTP email have the required environment variables configured.

### Message History

- `GET /api/communications/messages`

Query parameters:

- `provider`: `whatsapp`, `telegram`, or `email`
- `direction`: `outbound` or `inbound`
- `companyId`
- `personId`
- `search`
- `limit`

### Outbound Send

- `POST /api/communications/send`

Body:

- `provider`: `whatsapp`, `telegram`, or `email`
- `to`
- `subject` for email
- `body`
- `companyId` optional
- `personId` optional
- `dryRun` optional

When `COMMUNICATION_SEND_ENABLED=false`, every send request is forced into dry-run mode and saved to history without contacting WhatsApp, Telegram, or SMTP.

### Inbound Webhooks

- `GET /api/communications/webhooks/whatsapp`: WhatsApp webhook verification challenge
- `POST /api/communications/webhooks/whatsapp`: requires `X-Hub-Signature-256` and `WHATSAPP_APP_SECRET`
- `POST /api/communications/webhooks/telegram`: requires `x-telegram-bot-api-secret-token` and `TELEGRAM_WEBHOOK_SECRET`

Inbound webhook messages are saved into `CommunicationMessage` history and logged as CRM activity.
