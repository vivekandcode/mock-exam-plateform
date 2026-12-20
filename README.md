# Mock Exam Platform

A production-oriented mock examination platform built as a TypeScript monorepo using pnpm workspaces and Turborepo.

## Technology Stack

### Frontend (`apps/frontend`)
- React + TypeScript + Vite
- Tailwind CSS (`@tailwindcss/vite`)
- React Router
- TanStack Query
- Axios
- React Hook Form + Zod

### Backend (`apps/backend`)
- Node.js + Express.js + TypeScript
- Sequelize ORM + PostgreSQL (`pg`, `pg-hstore`, Neon SSL compatible)
- JWT (`jsonwebtoken`), `bcrypt`
- `helmet`, `cors`, `dotenv`, `zod`

### Monorepo & Deployment
- pnpm workspaces + Turborepo
- Shared TypeScript packages (`@mock-exam/config`, `@mock-exam/shared-types`, `@mock-exam/validations`)
- Vercel (two separate projects: frontend & backend)
- Neon PostgreSQL

## Monorepo Directory Structure

```text
mock-exam-platform/
├── apps/
│   ├── frontend/          # React + Vite SPA
│   └── backend/           # Express.js API & Vercel serverless entry
├── packages/
│   ├── config/            # Shared strict TypeScript base config
│   ├── shared-types/      # Shared TypeScript types & API interfaces
│   └── validations/       # Shared Zod validation schemas
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.json
├── .env.example
└── README.md
```

## Prerequisites

- **Node.js**: >= 20
- **pnpm**: 12.x (`corepack enable` or `npm install -g pnpm`)

## Installation

```bash
pnpm install
```

## Environment Variable Setup

Copy `.env.example` to `.env` in the root (and/or inside `apps/backend/.env` and `apps/frontend/.env` as needed):

```bash
cp .env.example .env
```

| Variable | Description | Default / Example |
| --- | --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection string | `postgresql://user:pass@host/db?sslmode=require` |
| `JWT_ACCESS_SECRET` | Secret for signing access tokens | — |
| `JWT_REFRESH_SECRET` | Secret for signing refresh tokens | — |
| `FRONTEND_ORIGIN` | Allowed CORS origin for backend | `http://localhost:5173` |
| `PORT` | Local backend server port | `3000` |
| `VITE_API_URL` | Backend API URL used by frontend | `http://localhost:3000/api` |

## Development Commands

Run from the repository root:

```bash
# Start both frontend and backend in parallel
pnpm dev

# Build all apps and packages
pnpm build

# Run TypeScript typechecking across the monorepo
pnpm typecheck

# Run lint across the monorepo
pnpm lint

# Clean build outputs
pnpm clean
```

### Local URLs
- **Frontend**: http://localhost:5173
- **Backend**: http://localhost:3000
- **Backend Health Check**: http://localhost:3000/api/health

## Neon PostgreSQL Configuration

1. Create a project in [Neon](https://neon.tech).
2. Copy the connection string (with `?sslmode=require`).
3. Set `DATABASE_URL` in your environment variables.
4. `apps/backend/src/database/sequelize.ts` automatically enables SSL when `DATABASE_URL` targets a non-local host or includes `sslmode=require`.

## Vercel Deployment Instructions

Deploy `apps/frontend` and `apps/backend` as **two separate Vercel projects** from the same GitHub repository.

### 1. Frontend Project
- **Root Directory**: `apps/frontend`
- **Framework Preset**: Vite
- **Build Command**: `pnpm build`
- **Output Directory**: `dist`
- **Environment Variables**:
  - `VITE_API_URL`: Your deployed backend URL + `/api` (e.g. `https://your-backend.vercel.app/api`)
- SPA routing fallback is configured in `apps/frontend/vercel.json`.

### 2. Backend Project
- **Root Directory**: `apps/backend`
- **Framework Preset**: Other
- **Build Command**: `pnpm build`
- **Environment Variables**:
  - `DATABASE_URL`
  - `JWT_ACCESS_SECRET`
  - `JWT_REFRESH_SECRET`
  - `FRONTEND_ORIGIN`: Your deployed frontend URL (e.g. `https://your-frontend.vercel.app`)
- Serverless entry point is at `apps/backend/api/index.ts` and routed via `apps/backend/vercel.json`.
# mock-exam-plateform
