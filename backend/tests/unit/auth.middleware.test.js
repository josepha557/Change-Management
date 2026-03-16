/**
 * Unit Tests — Auth Middleware
 *
 * Tests JWT authentication and role-based access control middleware
 * using mocked request/response objects (no database required).
 */

process.env.JWT_SECRET = 'test-secret';

const jwt = require('jsonwebtoken');

// Mock the User model before requiring auth middleware
jest.mock('../../src/models', () => ({
  User: {
    findByPk: jest.fn(),
  },
}));

const { authenticate, requireRole } = require('../../src/middleware/auth');
const { User } = require('../../src/models');

// ── Helpers ──────────────────────────────────────────────────────────────────

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

function mockNext() {
  return jest.fn();
}

// ── authenticate Middleware ──────────────────────────────────────────────────

describe('authenticate middleware', () => {
  afterEach(() => jest.clearAllMocks());

  test('returns 401 when no Authorization header', async () => {
    const req = { headers: {} };
    const res = mockRes();
    const next = mockNext();

    await authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Authentication required' });
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 401 when Authorization header is not Bearer', async () => {
    const req = { headers: { authorization: 'Basic abc123' } };
    const res = mockRes();
    const next = mockNext();

    await authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 401 for invalid/expired JWT', async () => {
    const req = { headers: { authorization: 'Bearer invalid.token.here' } };
    const res = mockRes();
    const next = mockNext();

    await authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Invalid token' });
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 401 when user not found in database', async () => {
    const token = jwt.sign({ userId: 'non-existent-id' }, process.env.JWT_SECRET);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = mockRes();
    const next = mockNext();

    User.findByPk.mockResolvedValue(null);

    await authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'User not found' });
    expect(next).not.toHaveBeenCalled();
  });

  test('attaches user to req and calls next for valid token', async () => {
    const mockUser = { id: 'user-123', name: 'Test User', role: 'requester' };
    const token = jwt.sign({ userId: mockUser.id }, process.env.JWT_SECRET);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = mockRes();
    const next = mockNext();

    User.findByPk.mockResolvedValue(mockUser);

    await authenticate(req, res, next);

    expect(req.user).toEqual(mockUser);
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  test('returns 401 for expired token', async () => {
    const token = jwt.sign({ userId: 'user-123' }, process.env.JWT_SECRET, { expiresIn: '0s' });

    // Wait a moment for the token to expire
    await new Promise(resolve => setTimeout(resolve, 10));

    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = mockRes();
    const next = mockNext();

    await authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});

// ── requireRole Middleware ───────────────────────────────────────────────────

describe('requireRole middleware', () => {
  test('calls next when user has required role', () => {
    const req = { user: { role: 'admin' } };
    const res = mockRes();
    const next = mockNext();

    requireRole('admin')(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  test('calls next when user has one of multiple allowed roles', () => {
    const req = { user: { role: 'approver' } };
    const res = mockRes();
    const next = mockNext();

    requireRole('admin', 'approver')(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  test('returns 403 when user lacks required role', () => {
    const req = { user: { role: 'requester' } };
    const res = mockRes();
    const next = mockNext();

    requireRole('admin')(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: 'Insufficient permissions' });
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 403 when user role not in any of the allowed roles', () => {
    const req = { user: { role: 'requester' } };
    const res = mockRes();
    const next = mockNext();

    requireRole('admin', 'approver', 'cab_member')(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
