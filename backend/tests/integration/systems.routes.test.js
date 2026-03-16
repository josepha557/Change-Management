/**
 * Integration Tests — Systems Routes
 *
 * Tests the system registry CRUD endpoints with role-based access control.
 * Uses mocked Sequelize models to avoid database dependency.
 */

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const express = require('express');
const supertest = require('supertest');
const jwt = require('jsonwebtoken');

// ── Mock Data Store ──────────────────────────────────────────────────────────

const mockSystems = new Map();
let systemCounter = 0;

const adminUser = { id: 'admin-1', name: 'Admin', role: 'admin', team: 'IT' };
const regularUser = { id: 'user-1', name: 'User', role: 'requester', team: 'Dev' };

const adminToken = jwt.sign({ userId: adminUser.id }, process.env.JWT_SECRET);
const userToken = jwt.sign({ userId: regularUser.id }, process.env.JWT_SECRET);

jest.mock('../../src/models', () => ({
  User: {
    findByPk: jest.fn((id) => {
      if (id === 'admin-1') return Promise.resolve(adminUser);
      if (id === 'user-1') return Promise.resolve(regularUser);
      return Promise.resolve(null);
    }),
  },
  SystemRegistry: {
    findAll: jest.fn(() => {
      const systems = [...mockSystems.values()].sort((a, b) => a.name.localeCompare(b.name));
      return Promise.resolve(systems);
    }),
    findByPk: jest.fn((id) => {
      const system = mockSystems.get(id);
      if (system) {
        system.update = jest.fn(async (data) => {
          Object.assign(system, data);
          mockSystems.set(id, system);
          return system;
        });
        system.destroy = jest.fn(async () => {
          mockSystems.delete(id);
        });
      }
      return Promise.resolve(system || null);
    }),
    create: jest.fn(async (data) => {
      const id = `sys-${++systemCounter}`;
      const system = { id, ...data };
      mockSystems.set(id, system);
      return system;
    }),
  },
}));

// Build app
const systemsRoutes = require('../../src/routes/systems');
const app = express();
app.use(express.json());
app.use('/api/systems', systemsRoutes);

const request = supertest(app);

describe('Systems Routes', () => {
  beforeEach(() => {
    mockSystems.clear();
    systemCounter = 0;
  });

  // ── List Systems ─────────────────────────────────────────────────────────

  describe('GET /api/systems', () => {
    test('returns all systems for authenticated user', async () => {
      mockSystems.set('sys-1', { id: 'sys-1', name: 'Active Directory' });
      mockSystems.set('sys-2', { id: 'sys-2', name: 'DNS Servers' });

      const res = await request
        .get('/api/systems')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
    });

    test('returns 401 without auth', async () => {
      const res = await request.get('/api/systems');
      expect(res.status).toBe(401);
    });
  });

  // ── Get Single System ────────────────────────────────────────────────────

  describe('GET /api/systems/:id', () => {
    test('returns system by ID', async () => {
      mockSystems.set('sys-1', { id: 'sys-1', name: 'Active Directory', criticality: 'critical' });

      const res = await request
        .get('/api/systems/sys-1')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Active Directory');
    });

    test('returns 404 for non-existent system', async () => {
      const res = await request
        .get('/api/systems/non-existent')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(404);
    });
  });

  // ── Create System (admin only) ───────────────────────────────────────────

  describe('POST /api/systems', () => {
    test('admin can create a system', async () => {
      const res = await request
        .post('/api/systems')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'New System',
          description: 'Test system',
          criticality: 'standard',
          userCount: 50,
          category: 'software',
        });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe('New System');
    });

    test('non-admin cannot create a system', async () => {
      const res = await request
        .post('/api/systems')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Sneaky System' });

      expect(res.status).toBe(403);
    });
  });

  // ── Update System (admin only) ───────────────────────────────────────────

  describe('PUT /api/systems/:id', () => {
    test('admin can update a system', async () => {
      mockSystems.set('sys-1', { id: 'sys-1', name: 'Old Name', criticality: 'standard' });

      const res = await request
        .put('/api/systems/sys-1')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Name' });

      expect(res.status).toBe(200);
    });

    test('non-admin cannot update', async () => {
      mockSystems.set('sys-1', { id: 'sys-1', name: 'System' });

      const res = await request
        .put('/api/systems/sys-1')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });

      expect(res.status).toBe(403);
    });

    test('returns 404 for non-existent system', async () => {
      const res = await request
        .put('/api/systems/non-existent')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Ghost' });

      expect(res.status).toBe(404);
    });
  });

  // ── Delete System (admin only) ───────────────────────────────────────────

  describe('DELETE /api/systems/:id', () => {
    test('admin can delete a system', async () => {
      mockSystems.set('sys-1', { id: 'sys-1', name: 'Doomed System' });

      const res = await request
        .delete('/api/systems/sys-1')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.message).toContain('deleted');
    });

    test('non-admin cannot delete', async () => {
      mockSystems.set('sys-1', { id: 'sys-1', name: 'Protected' });

      const res = await request
        .delete('/api/systems/sys-1')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(403);
    });
  });
});
