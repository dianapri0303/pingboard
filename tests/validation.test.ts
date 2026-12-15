import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createMonitorSchema, statsQuerySchema } from '../src/validation.js';

describe('createMonitorSchema', () => {
  it('accepts a valid monitor and sets the default interval', () => {
    const result = createMonitorSchema.safeParse({
      name: 'Google',
      url: 'https://www.google.com',
    });

    assert.equal(result.success, true);
    assert.deepEqual(result.data, {
      name: 'Google',
      url: 'https://www.google.com',
      intervalMinutes: 5,
    });
  });

  it('trims spaces around the name', () => {
    const result = createMonitorSchema.safeParse({
      name: '  Google  ',
      url: 'https://www.google.com',
    });

    assert.equal(result.data?.name, 'Google');
  });

  it('rejects an empty name', () => {
    const result = createMonitorSchema.safeParse({ name: '   ', url: 'https://www.google.com' });

    assert.equal(result.success, false);
  });

  it('rejects text that is not a URL', () => {
    const result = createMonitorSchema.safeParse({ name: 'Test', url: 'hello' });

    assert.equal(result.success, false);
  });

  it('rejects a URL that does not use http or https', () => {
    const result = createMonitorSchema.safeParse({ name: 'Test', url: 'ftp://files.example.com' });

    assert.equal(result.success, false);
  });

  for (const intervalMinutes of [0, 61, 2.5]) {
    it(`rejects intervalMinutes = ${intervalMinutes}`, () => {
      const result = createMonitorSchema.safeParse({
        name: 'Test',
        url: 'https://www.google.com',
        intervalMinutes,
      });

      assert.equal(result.success, false);
    });
  }
});

describe('statsQuerySchema', () => {
  it('uses 24 hours by default', () => {
    assert.deepEqual(statsQuerySchema.parse({}), { hours: 24 });
  });

  it('converts the text from the query string to a number', () => {
    assert.deepEqual(statsQuerySchema.parse({ hours: '72' }), { hours: 72 });
  });

  for (const hours of ['0', '721', 'abc']) {
    it(`rejects hours = ${hours}`, () => {
      assert.equal(statsQuerySchema.safeParse({ hours }).success, false);
    });
  }
});