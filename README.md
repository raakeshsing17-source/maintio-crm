# Maintio CRM

Personal CRM rebuilt with a separated React frontend, Node/Express backend, Prisma, and PostgreSQL in Docker.

## Stack

- Frontend: React, Vite, TypeScript, Tailwind CSS
- Backend: Node.js, Express, TypeScript, Prisma, Zod
- Database: PostgreSQL via Docker Compose
- Package manager: pnpm

## Development

Copy the example environment file:

```bash
cp .env.example .env
```

Start the database:

```bash
pnpm db:up
```

Install dependencies:

```bash
pnpm install
```

Run both apps:

```bash
pnpm dev
```
