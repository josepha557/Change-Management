# Change Management System

Automated Change Management web application with AI-powered risk evaluation, built from the design spec in `Change_Management_Design_Spec.pdf`.

## Tech Stack

- **Frontend**: React 18 + Vite (port 5173)
- **Backend**: Node.js + Express (port 3001)
- **Database**: PostgreSQL 16
- **AI Engine**: Claude API (Anthropic) with rule-based fallback when no API key is configured
- **Auth**: Standalone JWT (designed for future SSO swap-in)

## Project Structure

```
CM/
├── docker-compose.yml          # PostgreSQL container
├── backend/
│   ├── .env                    # Environment config (DB, JWT secret, Anthropic key)
│   ├── src/
│   │   ├── index.js            # Express server entry point
│   │   ├── config/database.js  # Sequelize + PostgreSQL connection
│   │   ├── models/             # Sequelize models
│   │   │   ├── index.js        # Model associations
│   │   │   ├── User.js         # Roles: requester, approver, admin, cab_member
│   │   │   ├── ChangeRequest.js
│   │   │   ├── RiskEvaluation.js
│   │   │   ├── SystemRegistry.js
│   │   │   └── AuditLog.js
│   │   ├── middleware/auth.js   # JWT authenticate + requireRole middleware
│   │   ├── routes/
│   │   │   ├── auth.js          # POST /register, /login, GET /me
│   │   │   ├── changes.js       # CRUD + /evaluate, /followup, /submit, /cancel
│   │   │   ├── systems.js       # System registry CRUD (admin only for writes)
│   │   │   └── dashboard.js     # Dashboard aggregation endpoint
│   │   ├── services/
│   │   │   ├── aiEvaluation.js  # Claude API integration + rule-based fallback
│   │   │   └── auditLog.js      # Audit log helper
│   │   └── seeds/seed.js        # Demo users + 12 sample systems
│   └── package.json
├── frontend/
│   ├── index.html
│   ├── vite.config.js           # Dev proxy /api -> localhost:3001
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx              # Router + protected routes
│   │   ├── api/client.js        # API client (fetch wrapper with JWT)
│   │   ├── context/AuthContext.jsx
│   │   ├── components/
│   │   │   ├── Layout.jsx       # Nav bar + page wrapper
│   │   │   ├── RiskBadge.jsx    # Color-coded LOW/MEDIUM/HIGH badge
│   │   │   └── StatusBadge.jsx  # Color-coded status badge
│   │   └── pages/
│   │       ├── Login.jsx
│   │       ├── Dashboard.jsx    # Stats, active changes, recent history
│   │       ├── NewChange.jsx    # Change request form (single-page layout)
│   │       ├── ChangeDetail.jsx # View change + AI evaluation + follow-up Q&A
│   │       └── SystemRegistryPage.jsx  # Admin CRUD for systems
│   └── package.json
```

## Getting Started

### Prerequisites
- Node.js (v18+)
- Docker (for PostgreSQL)

### Setup

```bash
# 1. Start PostgreSQL
docker compose up -d

# 2. Install backend deps & seed database
cd backend
npm install
npm run seed

# 3. Start API server
npm run dev

# 4. In a new terminal — install frontend deps & start dev server
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

### Demo Accounts

| Email | Password | Role |
|---|---|---|
| admin@company.com | admin123 | admin |
| john@company.com | password123 | requester |
| sarah@company.com | password123 | approver |
| mike@company.com | password123 | cab_member |

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | /api/auth/register | Register new user |
| POST | /api/auth/login | Login, returns JWT |
| GET | /api/auth/me | Current user profile |
| POST | /api/changes | Create change request |
| GET | /api/changes | List changes (filterable by status, requesterId) |
| GET | /api/changes/:id | Get change detail with evaluations |
| PUT | /api/changes/:id | Update/revise a change (draft or evaluated status only) |
| POST | /api/changes/:id/evaluate | Trigger AI risk evaluation |
| POST | /api/changes/:id/followup | Submit follow-up question answers |
| POST | /api/changes/:id/submit | Submit for approval |
| POST | /api/changes/:id/cancel | Cancel change request |
| GET | /api/systems | List all systems |
| POST | /api/systems | Create system (admin only) |
| PUT | /api/systems/:id | Update system (admin only) |
| DELETE | /api/systems/:id | Delete system (admin only) |
| GET | /api/dashboard | Dashboard data (active, history, stats) |
| GET | /api/health | Health check |

## AI Risk Evaluation

The AI engine uses a hybrid approach:
1. **Initial analysis** — Evaluates form data + system registry metadata automatically on submit
2. **Follow-up questions** (max 3) — Triggered when critical systems or high user impact (50+ users) detected
3. **Final evaluation** — Produces risk rating, summary, approval path, mitigation steps, and window recommendation

Risk ratings: **LOW** (manager only) → **MEDIUM** (manager + documented review) → **HIGH** (full CAB review)

When no Anthropic API key is configured, a rule-based fallback evaluator runs using the same risk criteria.

## Change Status Lifecycle

Draft → Under Evaluation → Evaluated → Pending Approval → Approved → In Progress → Completed

Also: Rolled Back, Rejected, Cancelled (from various stages)

Users can **revise & resubmit** from the Evaluated state, which resets to Draft for re-evaluation.

## Phased Delivery Plan

### Phase 1 (Current — Built)
- Change request form with all fields
- AI risk evaluation with follow-up flow
- Risk rating output with full evaluation report
- Revise and resubmit capability
- System registry (admin CRUD)
- REST API foundation
- JWT auth

### Phase 2 (Next)
- Tiered approval routing (manager vs. CAB based on risk)
- Email notifications for approval events
- In-app notification system
- Approval queue for managers and CAB members
- Change status lifecycle tracking (in-progress, completed, rolled back)

### Phase 3
- Dashboard with summary statistics and trend metrics
- Full audit log with search, filter, and export
- OpenAPI/Swagger documentation
- Integration hooks for future ticketing system

## Configuration

Key settings in `backend/.env`:
- `ANTHROPIC_API_KEY` — Set to enable Claude-powered evaluations (falls back to rules otherwise)
- `USER_IMPACT_THRESHOLD` — Number of users that triggers follow-up questions (default: 50)
- `JWT_SECRET` — Change in production
- `DB_*` — PostgreSQL connection settings

## Design Spec Reference

Full design specification: `Change_Management_Design_Spec.pdf` in the project root.
