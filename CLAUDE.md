# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Run Commands

```bash
# Start PostgreSQL
docker compose up -d postgres

# Backend (from backend/)
npm install
npm run dev          # Dev server with nodemon on http://localhost:3001
npm run seed         # Seed demo users + systems
npm test             # All tests (Jest)
npm run test:unit    # Unit tests only
npm run test:integration  # Integration tests only
npm run test:coverage     # Tests with coverage report

# Frontend (from frontend/)
npm install
npm run dev          # Vite dev server on http://localhost:5173
npm run build        # Production build
npm test             # All tests (Vitest)
npm run test:watch   # Watch mode
npm run test:coverage

# Docker full-stack
docker compose up -d --build
docker compose exec backend node src/seeds/seed.js
```

## Architecture

This is a full-stack Change Management System with AI-powered risk evaluation.

**Backend** (Express + Sequelize + PostgreSQL): CommonJS modules. All routes require JWT auth via `authenticate` middleware. Admin-only routes add `requireRole('admin')`.

**Frontend** (React 18 + Vite): ES modules. SPA with React Router. Auth state in `AuthContext`. All API calls go through `api/client.js` which auto-injects JWT from localStorage. Vite proxies `/api` to `localhost:3001` in dev.

### Key Data Flow: AI Evaluation

1. User creates a ChangeRequest (status: `draft`)
2. POST `/:id/evaluate` → `aiEvaluation.performInitialEvaluation()` runs
3. If `ANTHROPIC_API_KEY` is set, calls Claude API; otherwise uses deterministic rule-based fallback (`generateFallbackEvaluation`)
4. Risk triggers (critical systems, high user impact ≥50, security testing) determine if follow-up questions are generated (max 3)
5. If follow-up needed, user answers → POST `/:id/followup` → `performFollowUpEvaluation()` refines the rating
6. Each evaluation creates a new `RiskEvaluation` record (they stack, latest wins)

### Model Relationships

All models use UUIDs. Associations are defined in `backend/src/models/index.js`:
- User → hasMany → ChangeRequest (via `requesterId`)
- ChangeRequest → hasMany → RiskEvaluation (via `changeRequestId`)
- ChangeRequest ↔ SystemRegistry (many-to-many via `ChangeRequestSystems` junction table, aliased as `systems`)
- ChangeRequest → hasMany → AuditLog; User → hasMany → AuditLog (as `actor`)

### Change Status Lifecycle

`draft` → `under_evaluation` → `evaluated` → `pending_approval` → `approved` → `in_progress` → `completed`

Side states: `rolled_back`, `rejected`, `cancelled`. Revise & resubmit resets `evaluated` back to `draft`.

### Route Ordering Constraint

In `routes/changes.js`, static routes (`/meta/tags`, `/bulk-delete`, `/purge`) must be defined **before** `/:id` to avoid route conflicts.

## Testing Approach

- **Backend tests** mock Sequelize models (no database needed). Integration tests build a minimal Express app with the route under test and use supertest.
- **Frontend tests** mock `fetch` globally and use jsdom. Component tests use React Testing Library.
- Both test suites run without any external services.

## Environment Variables

Configured in root `.env` (dev) or `.env.production`. Key ones:
- `ANTHROPIC_API_KEY` — omit or leave empty to use rule-based fallback evaluator
- `JWT_SECRET` — required for auth
- `USER_IMPACT_THRESHOLD` — defaults to 50; controls when follow-up questions trigger
- Database: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`

## Roles

Four roles: `requester`, `approver`, `admin`, `cab_member`. Only `admin` can write to system registry, purge changes, or manage other users' changes. The User model's `toJSON()` strips the password field automatically.

## Frontend Styling

No CSS framework — all styling is inline via `style={{}}` props. Color schemes for badges are defined as config objects in `RiskBadge.jsx` and `StatusBadge.jsx`.
