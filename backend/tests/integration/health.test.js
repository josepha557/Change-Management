/**
 * Integration Tests — Health Check
 *
 * Tests the GET /api/health endpoint.
 */

const express = require('express');
const supertest = require('supertest');

const app = express();
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

const request = supertest(app);

describe('Health Check', () => {
  test('GET /api/health returns status ok', async () => {
    const res = await request.get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.timestamp).toBeDefined();
  });

  test('timestamp is a valid ISO string', async () => {
    const res = await request.get('/api/health');
    const date = new Date(res.body.timestamp);
    expect(date.toISOString()).toBe(res.body.timestamp);
  });
});
