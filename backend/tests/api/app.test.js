/**
 * API-level tests that do NOT require a database: they exercise the middleware
 * chain, the auth guard, request validation and the standard response envelope.
 * (Flows that touch the database live in tests/integration and self-skip without
 * a TEST_DATABASE_URL.)
 */
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';

let app;
beforeAll(() => {
  app = createApp();
});

describe('health & envelope', () => {
  it('GET /api/v1/health returns a success envelope with a requestId', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.requestId).toBeTruthy();
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('echoes an inbound x-request-id', async () => {
    const res = await request(app).get('/api/v1/health').set('x-request-id', 'trace-123');
    expect(res.body.requestId).toBe('trace-123');
  });
});

describe('authentication guard', () => {
  it('rejects an unauthenticated request to a protected route', async () => {
    const res = await request(app).get('/api/v1/customers');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a malformed bearer token', async () => {
    const res = await request(app).get('/api/v1/customers').set('authorization', 'Bearer not.a.jwt');
    expect(res.status).toBe(401);
    expect(['TOKEN_INVALID', 'UNAUTHENTICATED']).toContain(res.body.error.code);
  });
});

describe('request validation', () => {
  it('returns 400 VALIDATION_ERROR for a bad login body', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toBeTruthy();
  });
});

describe('not found', () => {
  it('returns a 404 envelope for an unknown route', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
