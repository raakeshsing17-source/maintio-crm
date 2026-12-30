# ChatGPT Agent Bridge for Maintio CRM

This guide explains how another ChatGPT chat or agent can work with Maintio CRM data.

## Why the Sales Funnel chat cannot find localhost

`http://localhost:5173` and `http://localhost:4000` are only available on this computer. A separate ChatGPT cloud chat does not run inside this machine, so it cannot open those local addresses directly.

Use one of these approaches:

1. **Local Codex task**: use Codex on this computer when the agent needs direct local access. This is the safest path because it can reach `localhost` and the local files.
2. **Public backend URL**: expose only the backend `http://localhost:4000` with a trusted tunnel or deployment, then connect that public HTTPS URL to the other ChatGPT chat as an API/action. Do this only when you are ready to protect it with credentials.

## Existing Login

The Maintio CRM desktop shortcut opens a short-lived local browser session automatically. Browser visits without the shortcut can still use the admin sign-in below.

Local browser login:

- Username: `admin`
- Password: stored in `backend/.env` as `AUTH_ADMIN_PASSWORD`

The backend returns an 8-hour bearer token from:

```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "your-local-admin-password"
}
```

Use the returned token for protected API calls:

```http
Authorization: Bearer <token>
```

## Permanent Agent API Key

After explicit approval, Maintio CRM supports a permanent agent key for tools that cannot use the browser login flow.

Set this header on protected API calls:

```http
x-crm-agent-key: <CRM_AGENT_API_KEY from backend/.env>
``` 

This key has admin-level CRM access for import, export, and writes. Rotate it immediately if it is shared with the wrong tool or person.

## Agent-Friendly Endpoints

These endpoints are protected by the same admin authentication.

### Export CRM Data

```http
GET /api/data/export
Authorization: Bearer <token>
```

Exports companies, people, interactions, follow-ups, opportunities, activity, and communication message history.

### Import Active CRM Data

```http
POST /api/data/import
Authorization: Bearer <token>
Content-Type: application/json
```

Use `dryRun: true` first to validate counts without writing.

```json
{
  "dryRun": true,
  "companies": [
    {
      "name": "ABC Engineering",
      "industry": "Manufacturing",
      "location": "Pune",
      "notes": "Potential maintenance software account"
    }
  ],
  "people": [
    {
      "companyName": "ABC Engineering",
      "name": "Rahul Sharma",
      "designation": "Maintenance Head",
      "phone": "+919999999999",
      "email": "rahul@example.com"
    }
  ],
  "interactions": [
    {
      "companyName": "ABC Engineering",
      "personName": "Rahul Sharma",
      "type": "phone_call",
      "subject": "Intro call",
      "notes": "Discussed maintenance process",
      "outcome": "Interested in demo"
    }
  ],
  "followUps": [
    {
      "companyName": "ABC Engineering",
      "personName": "Rahul Sharma",
      "actionRequired": "Schedule demo",
      "dueDate": "2026-09-16T10:00:00.000Z",
      "priority": "high"
    }
  ],
  "opportunities": [
    {
      "companyName": "ABC Engineering",
      "mainPersonName": "Rahul Sharma",
      "productService": "Maintio CMMS",
      "dealValue": 250000,
      "currency": "INR",
      "stage": "interested",
      "probability": 40
    }
  ]
}
```

Switch `dryRun` to `false` to write the data. The CRM creates missing companies, avoids duplicate people by name/email/phone inside a company, and writes an audit activity called `data_imported`.

### Prospect Queue Import

For raw prospect lists, keep using:

```http
POST /api/imports
Authorization: Bearer <token>
```

Use `preview: true` first, then commit with `preview: false`. This keeps raw data separate from active CRM work.

## Minimal OpenAPI Skeleton

When creating a custom API/action for a public backend URL, replace `https://YOUR-PUBLIC-BACKEND.example.com` with the exposed backend URL.

```yaml
openapi: 3.1.0
info:
  title: Maintio CRM Agent API
  version: 1.0.0
servers:
  - url: https://YOUR-PUBLIC-BACKEND.example.com
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
security:
  - bearerAuth: []
paths:
  /api/auth/login:
    post:
      operationId: login
      summary: Get a short-lived admin bearer token
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [username, password]
              properties:
                username:
                  type: string
                password:
                  type: string
      responses:
        "200":
          description: Login token
  /api/data/export:
    get:
      operationId: exportCrmData
      summary: Export CRM data
      responses:
        "200":
          description: CRM export
  /api/data/import:
    post:
      operationId: importCrmData
      summary: Import active CRM records
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                dryRun:
                  type: boolean
                companies:
                  type: array
                  items:
                    type: object
                people:
                  type: array
                  items:
                    type: object
                interactions:
                  type: array
                  items:
                    type: object
                followUps:
                  type: array
                  items:
                    type: object
                opportunities:
                  type: array
                  items:
                    type: object
      responses:
        "200":
          description: Import result
  /api/imports:
    post:
      operationId: importProspectQueue
      summary: Preview or commit raw prospect rows into the queue
      responses:
        "200":
          description: Queue import result
  /api/dashboard:
    get:
      operationId: getDashboard
      summary: Get today's sales work summary
      responses:
        "200":
          description: Dashboard data
```

## Security Note

Do not expose `localhost:5173`; that is the browser frontend. If you expose anything, expose only the backend API on port `4000`, keep authentication enabled, and do not share the admin password in normal chat messages.

The permanent CRM agent API key is enabled through `CRM_AGENT_API_KEY` in `backend/.env`. It grants broad access to import/export/write CRM data, so keep it private and rotate it if exposed.

