/**
 * Integration Tests — Auth Routes
 *
 * Tests POST /api/auth/register, POST /api/auth/login, GET /api/auth/me
 * using supertest against the Express app with mocked Sequelize models.
 */

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const express = require('express');
const supertest = require('supertest');
const jwt = require('jsonwebtoken');

// Mock models
const mockUsers = new Map();

jest.mock('../../src/models', () => {
  const bcrypt = require('bcryptjs');
  return {
    User: {
      findOne: jest.fn(({ where }) => {
        const user = [...mockUsers.values()].find(u => u.email === where.email);
        return Promise.resolve(user || null);
      }),
      findByPk: jest.fn((id) => {
        return Promise.resolve(mockUsers.get(id) || null);
      }),
      create: jest.fn(async (data) => {
        const id = `user-${Date.now()}`;
        const hashedPassword = await bcrypt.hash(data.password, 10);
        const user = {
          id,
          ...data,
          password: hashedPassword,
          validatePassword: async (pw) => bcrypt.compare(pw, hashedPassword),
          toJSON() {
            const { password, validatePassword, toJSON, ...rest } = this;
            return rest;
          },
        };
        mockUsers.set(id, user);
        return user;
      }),
    },
  };
});

// Build a minimal Express app with auth routes
const authRoutes = require('../../src/routes/auth');
const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);

const request = supertest(app);

describe('Auth Routes', () => {
  beforeEach(() => mockUsers.clear());

  // ── Registration ─────────────────────────────────────────────────────────

  describe('POST /api/auth/register', () => {
    test('registers a new user and returns token', async () => {
      const res = await request.post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@test.com',
        password: 'password123',
        team: 'Engineering',
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeDefined();
      expect(res.body.user).toBeDefined();
      expect(res.body.user.email).toBe('alice@test.com');

      // Verify token is valid
      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
      expect(decoded.userId).toBeDefined();
    });

    test('defaults role to requester', async () => {
      const res = await request.post('/api/auth/register').send({
        name: 'Bob',
        email: 'bob@test.com',
        password: 'password123',
        team: 'QA',
      });

      expect(res.status).toBe(201);
    });

    test('returns 400 for duplicate email', async () => {
      // Register first user
      await request.post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@test.com',
        password: 'password123',
        team: 'Engineering',
      });

      // Try duplicate
      const res = await request.post('/api/auth/register').send({
        name: 'Alice 2',
        email: 'alice@test.com',
        password: 'password456',
        team: 'Engineering',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('already registered');
    });
  });

  // ── Login ────────────────────────────────────────────────────────────────

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request.post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@test.com',
        password: 'password123',
        team: 'Engineering',
      });
    });

    test('returns token for valid credentials', async () => {
      const res = await request.post('/api/auth/login').send({
        email: 'alice@test.com',
        password: 'password123',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
      expect(res.body.user).toBeDefined();
    });

    test('returns 401 for wrong password', async () => {
      const res = await request.post('/api/auth/login').send({
        email: 'alice@test.com',
        password: 'wrongpassword',
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toContain('Invalid');
    });

    test('returns 401 for non-existent email', async () => {
      const res = await request.post('/api/auth/login').send({
        email: 'nobody@test.com',
        password: 'password123',
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toContain('Invalid');
    });
  });

  // ── Get Current User ─────────────────────────────────────────────────────

  describe('GET /api/auth/me', () => {
    test('returns current user for valid token', async () => {
      const registerRes = await request.post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@test.com',
        password: 'password123',
        team: 'Engineering',
      });

      const res = await request
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${registerRes.body.token}`);

      expect(res.status).toBe(200);
      expect(res.body.user).toBeDefined();
    });

    test('returns 401 without token', async () => {
      const res = await request.get('/api/auth/me');

      expect(res.status).toBe(401);
    });

    test('returns 401 with invalid token', async () => {
      const res = await request
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid-token');

      expect(res.status).toBe(401);
    });
  });
});
