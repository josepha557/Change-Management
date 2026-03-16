# Testing Guide — Change Management System

This document describes the testing strategy, test structure, and how to run tests for both the backend API and frontend React application.

---

## Overview

| Layer | Framework | Runner | Environment |
|-------|-----------|--------|-------------|
| Backend | Jest + Supertest | `npm test` | Node.js |
| Frontend | Vitest + React Testing Library | `npm test` | jsdom |

Both test suites use **mocked dependencies** (no live database or API calls required), so they can run anywhere Node.js is available.

---

## Backend Tests

### Setup

```bash
cd backend
npm install    # Installs jest, supertest as devDependencies
```

### Running Tests

```bash
# All tests
npm test

# Unit tests only (fast, no HTTP)
npm run test:unit

# Integration tests only (Express app + supertest)
npm run test:integration

# With coverage report
npm run test:coverage
```

### Test Structure

```
backend/tests/
├── setup.js                        # Sets JWT_SECRET, NODE_ENV for all tests
├── unit/
│   ├── aiEvaluation.test.js        # 13 tests
│   ├── auth.middleware.test.js      # 10 tests
│   └── auditLog.test.js            #  2 tests
└── integration/
    ├── auth.routes.test.js          #  8 tests
    ├── systems.routes.test.js       # 10 tests
    └── health.test.js               #  2 tests
```

### What's Tested

#### Unit Tests

**AI Evaluation Service** (`aiEvaluation.test.js`)
- LOW risk: non-critical system, low impact, off-hours, rollback present
- MEDIUM risk: critical system alone, high user impact alone, security testing
- HIGH risk: critical + high impact, critical + no rollback, 3+ factors
- Follow-up question generation and capping at 3
- Follow-up answer processing: risk reduction with positive signals, risk maintenance without
- Window recommendation logic (business hours vs. off-hours)
- Empty systems array handling
- Security-specific mitigation steps

**Auth Middleware** (`auth.middleware.test.js`)
- Missing Authorization header → 401
- Non-Bearer authorization → 401
- Invalid/malformed JWT → 401
- Expired JWT → 401
- User not found in database → 401
- Valid token → user attached to req, next() called
- Role-based access: single role, multiple roles, unauthorized role

**Audit Log Service** (`auditLog.test.js`)
- Creates audit entries with correct fields
- Supports all action types

#### Integration Tests

**Auth Routes** (`auth.routes.test.js`)
- POST /register: success, duplicate email rejection
- POST /login: valid credentials, wrong password, non-existent email
- GET /me: with valid token, without token, with invalid token

**Systems Routes** (`systems.routes.test.js`)
- GET /systems: returns list for authenticated user, 401 without auth
- GET /systems/:id: found, not found
- POST /systems: admin can create, non-admin gets 403
- PUT /systems/:id: admin can update, non-admin gets 403, not found
- DELETE /systems/:id: admin can delete, non-admin gets 403

**Health Check** (`health.test.js`)
- Returns status "ok"
- Returns valid ISO timestamp

### Mocking Strategy

Backend tests mock Sequelize models rather than using an in-memory database. This approach:
- Runs without PostgreSQL
- Tests application logic without ORM/database coupling
- Stays fast and deterministic
- Integration tests use supertest to make real HTTP requests against Express

---

## Frontend Tests

### Setup

```bash
cd frontend
npm install    # Installs vitest, @testing-library/react, jsdom, etc.
```

### Running Tests

```bash
# All tests
npm test

# Watch mode (re-runs on file changes)
npm run test:watch

# With coverage report
npm run test:coverage
```

### Test Structure

```
frontend/tests/
├── setup.js                        # jsdom setup, localStorage mock, fetch mock
├── components/
│   ├── RiskBadge.test.jsx          # 7 tests
│   └── StatusBadge.test.jsx        # 11 tests
├── api/
│   └── client.test.js              # 15 tests
└── context/
    └── AuthContext.test.jsx         # 6 tests
```

### What's Tested

#### Component Tests

**RiskBadge** (`RiskBadge.test.jsx`)
- Renders correct colors for LOW (green), MEDIUM (yellow), HIGH (red)
- Returns nothing for null/undefined level
- Falls back to medium styling for unknown levels
- Displays uppercase text via CSS

**StatusBadge** (`StatusBadge.test.jsx`)
- Renders all 10 status values with correct labels and colors
- Falls back gracefully for unknown status strings

#### API Client Tests

**API Client** (`client.test.js`)
- Auth: login, register, getMe send correct methods and payloads
- JWT injection: Bearer token included when present, omitted when absent
- Error handling: throws with server error message on non-ok response, generic message when none provided
- All change endpoints: create, list (with/without params), evaluate, follow-up, delete, bulk delete, purge
- System endpoints: list, create, delete
- Dashboard endpoint

#### Context Tests

**AuthContext** (`AuthContext.test.jsx`)
- Starts with no user when no token stored
- Restores user from stored token on mount
- Clears token if getMe fails on mount
- Login stores token and sets user
- Register stores token and sets user
- Logout clears token and user state
- Throws error when useAuth is used outside AuthProvider

### Mocking Strategy

Frontend tests mock:
- `fetch` globally — all API calls are intercepted, no network requests
- `localStorage` — deterministic storage behavior
- `api` module — for context tests, the API client is mocked at module level

---

## Running Tests in Docker

If you prefer to run tests inside containers:

```bash
# Backend
docker compose exec backend npm test

# Frontend (requires dev dependencies to be installed in the container)
# For CI, extend the Dockerfile to include devDependencies:
# RUN npm install (instead of npm ci --omit=dev)
```

---

## Adding New Tests

### Backend

1. Create a file in `backend/tests/unit/` or `backend/tests/integration/`
2. Name it `*.test.js`
3. Set `process.env.JWT_SECRET = 'test-secret'` at the top if needed
4. Mock models with `jest.mock('../../src/models', () => ({...}))`
5. For integration tests, build a minimal Express app with the routes you're testing

### Frontend

1. Create a file in `frontend/tests/` matching the source structure
2. Name it `*.test.{js,jsx}`
3. Import from `@testing-library/react` for component tests
4. Mock fetch with `global.fetch = vi.fn()` for API tests
5. Use `vi.mock()` for module-level mocks

---

## CI Integration

Example GitHub Actions workflow:

```yaml
name: Tests
on: [push, pull_request]

jobs:
  backend-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - run: cd backend && npm install
      - run: cd backend && npm test

  frontend-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - run: cd frontend && npm install
      - run: cd frontend && npm test
```
