import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import request from 'supertest';
import { app } from '../src/app.js';

describe('API input checks', () => {
  it('returns 404 for an unknown route', async () => {
    const response = await request(app).get('/hello');

    assert.equal(response.status, 404);
    assert.deepEqual(response.body, { message: 'Route not found' });
  });

  it('returns 400 for an id that is not a number', async () => {
    const response = await request(app).get('/monitors/abc');

    assert.equal(response.status, 400);
    assert.deepEqual(response.body, { message: 'Invalid id' });
  });

  it('returns 400 with errors for every invalid field', async () => {
    const response = await request(app)
      .post('/monitors')
      .send({ name: '', url: 'hello', intervalMinutes: 120 });

    assert.equal(response.status, 400);
    assert.equal(response.body.message, 'Validation failed');

    const fields = response.body.errors.map((error: { field: string }) => error.field);
    assert.ok(fields.includes('name'));
    assert.ok(fields.includes('url'));
    assert.ok(fields.includes('intervalMinutes'));
  });

  it('returns 400 for broken JSON', async () => {
    const response = await request(app)
      .post('/monitors')
      .set('Content-Type', 'application/json')
      .send('{"name": ');

    assert.equal(response.status, 400);
    assert.deepEqual(response.body, { message: 'Invalid JSON' });
  });

  it('returns 400 for an invalid stats period', async () => {
    const response = await request(app).get('/monitors/1/stats?hours=0');

    assert.equal(response.status, 400);
  });
});