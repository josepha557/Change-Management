# Change Management System

An automated Change Management web application with AI-powered risk evaluation, built for IT organizations managing infrastructure, software, and security testing changes. The system provides structured change request workflows, intelligent risk assessment via Claude AI (with rule-based fallback), role-based access control, and full audit logging.

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Testing](#testing)
- [API Reference](#api-reference)
- [AI Risk Evaluation](#ai-risk-evaluation)
- [Change Status Lifecycle](#change-status-lifecycle)
- [Authentication & Authorization](#authentication--authorization)
- [Configuration](#configuration)
- [Deployment](#deployment)
- [Phased Delivery Plan](#phased-delivery-plan)

---

## Features

### Phase 1 (Current)
- **Change Request Management** — Create, edit, and track change requests through their lifecycle
- **AI Risk Evaluation** — Automated risk assessment using Claude AI with intelligent follow-up questions
- **Rule-Based Fallback** — Full risk evaluation capability even without an API key
- **System Registry** — Centralized registry of IT systems with criticality ratings and dependency tracking
- **Role-Based Access Control** — Four roles: requester, approver, admin, cab_member
- **Dashboard** — Real-time overview with active changes, risk breakdown, and rollback rate metrics
- **Audit Logging** — Every action is logged for compliance and traceability
- **Revise & Resubmit** — Users can revise evaluated changes and trigger re-evaluation
- **Bulk Operations** — Bulk delete and purge old changes (admin)
- **JWT Authentication** — Stateless auth designed for future SSO integration

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | React 18, Vite | Single-page application with dev hot-reload |
| Backend | Node.js, Express.js | REST API server |
| ORM | Sequelize 6 | PostgreSQL object-relational mapping |
| Database | PostgreSQL 16 | Primary data store |
| AI Engine | Claude API (@anthropic-ai/sdk) | Intelligent risk evaluation |
| Auth | JWT (jsonwebtoken) | Stateless authentication |
| Passwords | bcryptjs | Secure password hashing (10 rounds) |
| Containers | Docker, Docker Compose | Production deployment |
| Web Server | Nginx | Production frontend serving + API proxy |
| Backend Testing | Jest, Supertest | Unit and integration tests |
| Frontend Testing | Vitest, React Testing Library | Component and integration tests |

---

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌──────────────┐
│                 │     │                 │     │              │
│  React SPA      │────▶│  Express API    │────▶│  PostgreSQL  │
│  (Vite/Nginx)   │     │  (Port 3001)    │     │  (Port 5432) │
│  Port 5173/80   │     │                 │     │              │
│                 │     │                 │     │              │
└─────────────────┘     └────────┬────────┘     └──────────────┘
                                │
                                ▼
                        ┌───────────────┐
                        │  Claude API   │
                        │  (External)   │
                        │  + Fallback   │
                        └───────────────┘
```

### Data Flow

1. **User** submits a change request via the React frontend
2. **Frontend** sends authenticated API calls (JWT Bearer token)
3. **Backend** validates auth, processes the request, stores in PostgreSQL
4. **AI Evaluation** — When triggered, sends change details to Claude API for risk assessment
5. **Follow-Up Loop** — If risk triggers are detected, AI generates clarifying questions; user answers refine the evaluation
6. **Dashboard** — Aggregates active changes, risk metrics, and history

---

## Project Structure

```
CM/
├── docker-compose.yml              # Multi-container orchestration
├── .env                            # Development environment config
├── .env.production                 # Production environment template
├── DEPLOY.md                       # Deployment guide
├── Change_Management_Design_Spec.pdf
│
├── backend/
│   ├── Dockerfile                  # Multi-stage Node.js build
│   ├── package.json
│   ├── jest.config.js              # Test configuration
│   ├── src/
│   │   ├── index.js                # Express server entry point
│   │   ├── config/
│   │   │   └── database.js         # Sequelize PostgreSQL connection
│   │   ├── models/
│   │   │   ├── index.js            # Model associations & exports
│   │   │   ├── User.js             # User model (roles, password hashing)
│   │   │   ├── ChangeRequest.js    # Change request with full status lifecycle
│   │   │   ├── RiskEvaluation.js   # AI evaluation results
│   │   │   ├── SystemRegistry.js   # IT system catalog
│   │   │   └── AuditLog.js         # Action audit trail
│   │   ├── middleware/
│   │   │   └── auth.js             # JWT authentication + role enforcement
│   │   ├── routes/
│   │   │   ├── auth.js             # Register, login, current user
│   │   │   ├── changes.js          # Change CRUD + evaluation workflow
│   │   │   ├── systems.js          # System registry CRUD (admin writes)
│   │   │   └── dashboard.js        # Dashboard aggregation
│   │   ├── services/
│   │   │   ├── aiEvaluation.js     # Claude API + rule-based fallback
│   │   │   └── auditLog.js         # Audit log helper
│   │   └── seeds/
│   │       └── seed.js             # Demo data: 4 users + 12 systems
│   └── tests/
│       ├── setup.js                # Global test setup
│       ├── unit/
│       │   ├── aiEvaluation.test.js    # Risk evaluation logic tests
│       │   ├── auth.middleware.test.js  # JWT & role middleware tests
│       │   └── auditLog.test.js        # Audit logging tests
│       └── integration/
│           ├── auth.routes.test.js     # Auth endpoint tests
│           ├── systems.routes.test.js  # System registry endpoint tests
│           └── health.test.js          # Health check tests
│
├── frontend/
│   ├── Dockerfile                  # Two-stage build (Node → Nginx)
│   ├── nginx.conf                  # Nginx config with API proxy
│   ├── index.html                  # HTML entry point
│   ├── package.json
│   ├── vite.config.js              # Dev server + API proxy config
│   ├── vitest.config.js            # Test configuration
│   ├── src/
│   │   ├── main.jsx                # React DOM render
│   │   ├── App.jsx                 # Router + protected routes
│   │   ├── api/
│   │   │   └── client.js           # Fetch wrapper with JWT injection
│   │   ├── context/
│   │   │   └── AuthContext.jsx     # Auth state management
│   │   ├── components/
│   │   │   ├── Layout.jsx          # Nav bar + page wrapper
│   │   │   ├── RiskBadge.jsx       # Color-coded risk badge (LOW/MEDIUM/HIGH)
│   │   │   └── StatusBadge.jsx     # Color-coded status badge
│   │   └── pages/
│   │       ├── Login.jsx           # Login form
│   │       ├── Dashboard.jsx       # Stats + active changes + history
│   │       ├── NewChange.jsx       # Change request creation form
│   │       ├── ChangeDetail.jsx    # Change view + evaluation + follow-up
│   │       ├── ManageChanges.jsx   # List, filter, bulk operations
│   │       └── SystemRegistryPage.jsx  # Admin system CRUD
│   └── tests/
│       ├── setup.js                # Global test setup (jsdom, fetch mock)
│       ├── components/
│       │   ├── RiskBadge.test.jsx      # Risk badge rendering tests
│       │   └── StatusBadge.test.jsx    # Status badge rendering tests
│       ├── api/
│       │   └── client.test.js          # API client method tests
│       └── context/
│           └── AuthContext.test.jsx     # Auth context integration tests
```

---

## Getting Started

### Prerequisites

- **Node.js** v18+ and npm
- **Docker** (for PostgreSQL, or use a standalone PostgreSQL 16 instance)

### Quick Start

```bash
# 1. Start PostgreSQL via Docker
docker compose up -d postgres

# 2. Install and start backend
cd backend
npm install
npm run seed      # Create demo users + systems
npm run dev       # Starts on http://localhost:3001

# 3. In a new terminal — install and start frontend
cd frontend
npm install
npm run dev       # Starts on http://localhost:5173
```

Open **http://localhost:5173** and log in with a demo account.

### Demo Accounts

| Email | Password | Role | Team |
|-------|----------|------|------|
| admin@company.com | admin123 | admin | IT Management |
| john@company.com | password123 | requester | Infrastructure |
| sarah@company.com | password123 | approver | IT Management |
| mike@company.com | password123 | cab_member | IT Management |

### Demo Systems (Seeded)

12 systems across criticality levels: Active Directory, Core Database Server, Network Backbone, Web Application, DNS Servers (critical); Email Server, VPN Gateway, CI/CD Pipeline, Monitoring Stack, Backup System (high); Internal HR Portal, File Server (standard).

---

## Testing

### Backend Tests (Jest + Supertest)

```bash
cd backend
npm install           # Includes jest, supertest as devDependencies

# Run all tests
npm test

# Run only unit tests
npm run test:unit

# Run only integration tests
npm run test:integration

# Run with coverage report
npm run test:coverage
```

**Test structure:**

| Test File | Type | What It Tests |
|-----------|------|---------------|
| `tests/unit/aiEvaluation.test.js` | Unit | Risk rating logic, trigger detection, follow-up generation, answer processing |
| `tests/unit/auth.middleware.test.js` | Unit | JWT validation, token expiry, role-based access control |
| `tests/unit/auditLog.test.js` | Unit | Audit log entry creation |
| `tests/integration/auth.routes.test.js` | Integration | Registration, login, duplicate email, token validation |
| `tests/integration/systems.routes.test.js` | Integration | System CRUD with admin/non-admin role enforcement |
| `tests/integration/health.test.js` | Integration | Health check endpoint |

### Frontend Tests (Vitest + React Testing Library)

```bash
cd frontend
npm install           # Includes vitest, @testing-library/* as devDependencies

# Run all tests
npm test

# Run in watch mode (re-runs on file changes)
npm run test:watch

# Run with coverage report
npm run test:coverage
```

**Test structure:**

| Test File | Type | What It Tests |
|-----------|------|---------------|
| `tests/components/RiskBadge.test.jsx` | Component | Risk badge rendering, colors, null/undefined handling |
| `tests/components/StatusBadge.test.jsx` | Component | All 10 status labels, colors, unknown status fallback |
| `tests/api/client.test.js` | Unit | All API methods, JWT header injection, error handling |
| `tests/context/AuthContext.test.jsx` | Integration | Login/logout flow, token persistence, mount restore |

### Running All Tests via Docker

```bash
# Backend tests inside the container
docker compose exec backend npm test

# Frontend tests (requires dev dependencies)
docker compose exec frontend npm test
```

---

## API Reference

All endpoints are prefixed with `/api`. Authenticated routes require `Authorization: Bearer <token>` header.

### Authentication

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | No | Register a new user |
| POST | `/api/auth/login` | No | Login and receive JWT |
| GET | `/api/auth/me` | Yes | Get current user profile |

**POST /api/auth/register**
```json
{
  "name": "Jane Smith",
  "email": "jane@company.com",
  "password": "securepassword",
  "team": "Infrastructure",
  "role": "requester"     // optional, defaults to "requester"
}
```
Response (201): `{ "user": {...}, "token": "eyJ..." }`

**POST /api/auth/login**
```json
{
  "email": "jane@company.com",
  "password": "securepassword"
}
```
Response (200): `{ "user": {...}, "token": "eyJ..." }`

### Change Requests

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/changes` | Yes | Create change request |
| GET | `/api/changes` | Yes | List changes (query: `?status=draft&requesterId=uuid`) |
| GET | `/api/changes/meta/tags` | Yes | Get all unique tags |
| POST | `/api/changes/bulk-delete` | Yes | Bulk delete (admins: any; others: own only) |
| POST | `/api/changes/purge` | Yes (admin) | Purge old completed/cancelled changes |
| GET | `/api/changes/:id` | Yes | Get change with evaluations |
| PUT | `/api/changes/:id` | Yes | Update change (draft/evaluated status only) |
| POST | `/api/changes/:id/evaluate` | Yes | Trigger AI risk evaluation |
| POST | `/api/changes/:id/followup` | Yes | Submit follow-up answers |
| POST | `/api/changes/:id/submit` | Yes | Submit for approval |
| POST | `/api/changes/:id/cancel` | Yes | Cancel change |
| DELETE | `/api/changes/:id` | Yes | Delete change |

**POST /api/changes** — Create a change request
```json
{
  "title": "Upgrade Active Directory to 2025",
  "changeType": "infrastructure",
  "team": "Infrastructure",
  "justification": "End of support for current version",
  "scheduledStart": "2026-03-22T02:00:00Z",
  "scheduledEnd": "2026-03-22T06:00:00Z",
  "estimatedImpactedUsers": 5000,
  "hasRollbackPlan": true,
  "rollbackDescription": "Restore from snapshot taken before upgrade",
  "systemsAffected": ["uuid-of-active-directory"],
  "customSystems": [],
  "tags": ["critical", "planned"]
}
```

**POST /api/changes/:id/evaluate** — Trigger AI evaluation
- No request body needed
- Returns the RiskEvaluation record with rating, summary, mitigation steps, and any follow-up questions

**POST /api/changes/:id/followup** — Submit follow-up answers
```json
{
  "answers": [
    "Yes, tested on staging environment with no issues",
    "Rollback takes approximately 15 minutes via snapshot restore",
    "Phased rollout planned: pilot group first, then full deployment"
  ]
}
```

### System Registry

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/systems` | Yes | List all systems |
| GET | `/api/systems/:id` | Yes | Get single system |
| POST | `/api/systems` | Yes (admin) | Create system |
| PUT | `/api/systems/:id` | Yes (admin) | Update system |
| DELETE | `/api/systems/:id` | Yes (admin) | Delete system |

**POST /api/systems** — Create a system (admin only)
```json
{
  "name": "Core Database Server",
  "description": "Primary PostgreSQL cluster for all applications",
  "criticality": "critical",
  "userCount": 5000,
  "category": "infrastructure",
  "dependencies": ["Network Backbone", "DNS Servers"]
}
```

### Dashboard

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/dashboard` | Yes | Dashboard data |

Response includes:
- `activeChanges` — All non-terminal change requests with systems, requester, and latest evaluation
- `recentHistory` — Last 30 days of completed/cancelled/rejected/rolled-back changes
- `stats.totalThisMonth` — Total changes created this month
- `stats.riskBreakdown` — Count of low/medium/high evaluations this month
- `stats.rollbackRate` — Percentage of completed changes that were rolled back

### Health Check

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/health` | No | Health check |

Response: `{ "status": "ok", "timestamp": "2026-03-16T..." }`

---

## AI Risk Evaluation

The evaluation engine uses a hybrid approach with Claude AI as the primary evaluator and a comprehensive rule-based system as fallback.

### How It Works

1. **Trigger Detection** — The system identifies risk triggers:
   - Critical systems involved
   - High user impact (>= configurable threshold, default 50)
   - Security testing activity

2. **Initial Evaluation** — Produces:
   - **Risk Rating**: LOW, MEDIUM, or HIGH
   - **Risk Summary**: Plain-language explanation with cited factors
   - **Approval Path**: `manager_only`, `manager_documented`, or `cab_review`
   - **Mitigation Steps**: Actionable recommendations
   - **Window Recommendation**: Scheduling advice if maintenance window is risky
   - **Follow-Up Questions**: Up to 3 targeted clarifying questions (if triggers detected)

3. **Follow-Up Round** — If questions were generated:
   - User provides answers
   - AI re-evaluates with additional context
   - Risk level may be adjusted up or down

### Risk Rating Criteria

| Rating | Criteria | Approval Path |
|--------|----------|---------------|
| LOW | Non-critical systems, <50 users, rollback plan present, outside business hours | Manager approval only |
| MEDIUM | Moderate impact, important systems, or some risk factors | Manager + documented review |
| HIGH | Critical systems + high impact, missing rollback, 3+ risk factors | Full CAB review required |

### Business Hours Detection

Changes scheduled Monday-Friday 8 AM - 6 PM (server local time) are flagged as during business hours, which increases risk rating.

### Fallback Evaluator

When no `ANTHROPIC_API_KEY` is configured (or the API call fails), the system uses a deterministic rule-based evaluator that applies the same risk criteria. This ensures the system is fully functional without an API key.

---

## Change Status Lifecycle

```
                    ┌──────────────────────────────────────────┐
                    │                                          │
                    ▼                                          │
Draft ──▶ Under Evaluation ──▶ Evaluated ──▶ Pending Approval ──▶ Approved ──▶ In Progress ──▶ Completed
  │                              │    ▲                                           │
  │                              │    │                                           │
  │                              │    └── Revise & Resubmit (resets to Draft)     │
  │                              │                                                ▼
  └──── Cancel ──────────────────┴────────────────────────────────────────── Rolled Back
                                                                              Rejected
                                                                              Cancelled
```

| Status | Description |
|--------|-------------|
| `draft` | Created, not yet evaluated |
| `under_evaluation` | AI evaluation in progress |
| `evaluated` | Evaluation complete, awaiting action |
| `pending_approval` | Submitted for approval routing |
| `approved` | Approved for implementation |
| `in_progress` | Implementation underway |
| `completed` | Successfully implemented |
| `rolled_back` | Implemented but reverted |
| `rejected` | Denied by approver/CAB |
| `cancelled` | Cancelled by requester or admin |

---

## Authentication & Authorization

### JWT Authentication

- Tokens are issued on login/register with 24-hour expiry
- Sent as `Authorization: Bearer <token>` on all authenticated requests
- Tokens are stateless (no server-side session storage)

### Roles

| Role | Capabilities |
|------|-------------|
| `requester` | Create/edit own changes, view all changes, trigger evaluations |
| `approver` | All requester capabilities + approval queue (Phase 2) |
| `admin` | All capabilities + system registry CRUD, bulk delete, purge, manage any change |
| `cab_member` | All requester capabilities + CAB review queue (Phase 2) |

### Access Control Summary

| Operation | requester | approver | admin | cab_member |
|-----------|:---------:|:--------:|:-----:|:----------:|
| Create change | x | x | x | x |
| Edit own change | x | x | x | x |
| Edit any change | | | x | |
| Delete own change | x | x | x | x |
| Delete any change | | | x | |
| Bulk delete (own) | x | x | x | x |
| Bulk delete (any) | | | x | |
| Purge old changes | | | x | |
| System registry (read) | x | x | x | x |
| System registry (write) | | | x | |

---

## Configuration

All configuration is via environment variables, loaded from `.env` in development.

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DB_NAME` | No | `change_management` | PostgreSQL database name |
| `DB_USER` | No | `postgres` | Database user |
| `DB_PASSWORD` | Yes | `postgres` | Database password |
| `DB_HOST` | No | `localhost` | Database host |
| `DB_PORT` | No | `5432` | Database port |
| `JWT_SECRET` | Yes | — | Secret for JWT signing (use `openssl rand -hex 32`) |
| `ANTHROPIC_API_KEY` | No | — | Enables Claude AI evaluations; falls back to rules without it |
| `USER_IMPACT_THRESHOLD` | No | `50` | User count that triggers follow-up questions |
| `PORT` | No | `3001` | Backend API port |
| `APP_PORT` | No | `80` | Frontend port (Docker deployment) |

---

## Deployment

See **[DEPLOY.md](DEPLOY.md)** for the full deployment guide covering:

- Docker installation on macOS, Ubuntu, and RHEL
- Environment variable configuration
- Building and starting containers
- Database seeding
- HTTPS setup with Caddy
- Production hardening checklist
- Troubleshooting common issues

### Quick Docker Deploy

```bash
cp .env.production .env
# Edit .env with your passwords, JWT secret, and optional API key
docker compose up -d --build
docker compose exec backend node src/seeds/seed.js
```

---

## Phased Delivery Plan

### Phase 1 (Current)
- Change request form with all fields
- AI risk evaluation with follow-up flow
- Risk rating output with full evaluation report
- Revise and resubmit capability
- System registry (admin CRUD)
- REST API foundation
- JWT authentication
- Dashboard with stats and metrics
- Bulk delete and purge operations
- Full audit logging
- Automated test suites (backend + frontend)

### Phase 2 (Next)
- Tiered approval routing (manager vs. CAB based on risk level)
- Email notifications for approval events
- In-app notification system
- Approval queue for managers and CAB members
- Change status lifecycle management (in-progress, completed, rolled back)

### Phase 3
- Advanced dashboard analytics with trend metrics
- Full audit log with search, filter, and export
- OpenAPI/Swagger documentation
- Integration hooks for external ticketing systems (ServiceNow, Jira)

---

## Design Spec Reference

Full design specification: `Change_Management_Design_Spec.pdf` in the project root.
