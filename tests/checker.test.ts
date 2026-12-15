import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { checkUrl } from '../src/checker.js';

let server: Server;
let baseUrl: string;

const getClosedPort = async (): Promise<number> => {
  const tempServer = createServer();
  await new Promise<void>((resolve) => tempServer.listen(0, resolve));
  const { port } = tempServer.address() as AddressInfo;
  await new Promise<void>((resolve) => tempServer.close(() => resolve()));
  return port;
};

before(async () => {
  server = createServer((req, res) => {
    if (req.url === '/ok') {
      res.writeHead(200).end('OK');
    } else if (req.url === '/broken') {
      res.writeHead(500).end('Error');
    } else if (req.url === '/slow') {
      setTimeout(() => res.writeHead(200).end('Late'), 1000);
    } else {
      res.writeHead(404).end('Not found');
    }
  });

  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://localhost:${port}`;
});

after(() => {
  server.closeAllConnections();
  server.close();
});

describe('checkUrl', () => {
  it('marks a website as up when it answers with 200', async () => {
    const result = await checkUrl(`${baseUrl}/ok`);

    assert.equal(result.isUp, true);
    assert.equal(result.statusCode, 200);
    assert.equal(result.error, null);
    assert.ok(result.responseTimeMs >= 0);
  });

  it('marks a website as down when it answers with 500', async () => {
    const result = await checkUrl(`${baseUrl}/broken`);

    assert.equal(result.isUp, false);
    assert.equal(result.statusCode, 500);
    assert.equal(result.error, 'HTTP 500');
  });

  it('marks a website as down when it does not answer in time', async () => {
    const result = await checkUrl(`${baseUrl}/slow`, 200);

    assert.equal(result.isUp, false);
    assert.equal(result.statusCode, null);
    assert.equal(result.error, 'No response within 0.2 seconds');
  });

  it('marks a website as down when nothing is listening on the port', async () => {
    const port = await getClosedPort();
    const result = await checkUrl(`http://localhost:${port}`);

    assert.equal(result.isUp, false);
    assert.equal(result.statusCode, null);
    assert.equal(result.error, 'ECONNREFUSED');
  });

  it('explains why a blocked port cannot be checked', async () => {
    const result = await checkUrl('http://localhost:6000');

    assert.equal(result.isUp, false);
    assert.equal(result.error, 'bad port');
  });
});