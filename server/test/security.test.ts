/**
 * Defensive security tests for the Levush API.
 *
 * Runs fully offline: Firestore and Firebase Auth are pointed at local emulator
 * addresses (a fake auth server below; nothing listens for Firestore), so these
 * tests can never read or write production data. Run with `npm run test:security`.
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

// ── Isolation: refuse to run against real Firebase ──
const AUTH_PORT = 9799;
process.env.FIREBASE_AUTH_EMULATOR_HOST = `127.0.0.1:${AUTH_PORT}`;
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:1'; // nothing listens: DB calls fail locally, never hit prod
process.env.ADMIN_EMAILS = 'admin@levush.com';
delete process.env.VERCEL;
delete process.env.CLIENT_ORIGIN;

// Fake Auth emulator: `verifyIdToken` looks the user up here.
const users = new Map<string, { email: string; emailVerified: boolean }>();
const authServer = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const ids: string[] = (JSON.parse(body || '{}').localId as string[]) ?? [];
    const found = ids.filter((id) => users.has(id)).map((id) => ({ localId: id, ...users.get(id), disabled: false, validSince: '0' }));
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(found.length ? { users: found } : {}));
  });
});

/** An unsigned ID token, accepted only by the Auth emulator. */
function tokenFor(uid: string, email: string, emailVerified = true) {
  users.set(uid, { email, emailVerified });
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
    iss: 'https://securetoken.google.com/levush',
    aud: 'levush',
    sub: uid,
    user_id: uid,
    auth_time: now,
    iat: now,
    exp: now + 3600,
    email,
    email_verified: emailVerified,
  })}.`;
}

let base = '';
let server: http.Server;

before(async () => {
  await new Promise<void>((r) => authServer.listen(AUTH_PORT, '127.0.0.1', r));
  const { default: app } = await import('../src/app.js');
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server?.close();
  authServer.close();
});

const call = (method: string, path: string, opts: { token?: string; body?: unknown; raw?: string; headers?: Record<string, string> } = {}) =>
  fetch(`${base}${path}`, {
    method,
    headers: {
      ...(opts.body !== undefined || opts.raw !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      ...opts.headers,
    },
    body: opts.raw ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
  });

/** Every admin-only endpoint (method, path, body). */
const ADMIN_ENDPOINTS: Array<[string, string, unknown?]> = [
  ['GET', '/api/orders'],
  ['PATCH', '/api/orders/LV-AAAAAAAA', { status: 'paid' }],
  ['GET', '/api/coupons'],
  ['POST', '/api/coupons', { code: 'HACK50', kind: 'percent', value: 50 }],
  ['PUT', '/api/coupons/HACK50', { value: 90 }],
  ['DELETE', '/api/coupons/HACK50'],
  ['GET', '/api/coupons/HACK50/redemptions'],
  ['PUT', '/api/settings', { shippingFee: 0 }],
  ['POST', '/api/products', { name: 'x', price: 1 }],
  ['PUT', '/api/products/some-id', { price: 1 }],
  ['DELETE', '/api/products/some-id'],
  ['GET', '/api/messages'],
  ['PATCH', '/api/messages/some-id', { read: true }],
  ['DELETE', '/api/messages/some-id'],
  ['GET', '/api/stock-alerts'],
  ['PATCH', '/api/stock-alerts/some-id', { notified: true }],
  ['DELETE', '/api/stock-alerts/some-id'],
  ['GET', '/api/reviews/all'],
  ['PATCH', '/api/reviews/some-id', { status: 'approved' }],
  ['DELETE', '/api/reviews/some-id'],
];

describe('Access control (A01 / API5 BFLA)', () => {
  for (const [method, path, body] of ADMIN_ENDPOINTS) {
    test(`${method} ${path} → 401 without a token`, async () => {
      const r = await call(method, path, { body });
      assert.equal(r.status, 401);
    });
    test(`${method} ${path} → 401 with a garbage token`, async () => {
      const r = await call(method, path, { body, token: 'not-a-jwt' });
      assert.equal(r.status, 401);
    });
    test(`${method} ${path} → 403 for a signed-in customer`, async () => {
      const r = await call(method, path, { body, token: tokenFor('cust-1', 'shopper@example.com') });
      assert.equal(r.status, 403);
    });
  }

  test('a customer can’t become admin by claiming a different email in the request', async () => {
    const r = await call('GET', '/api/orders', {
      token: tokenFor('cust-2', 'shopper2@example.com'),
      headers: { 'X-User-Email': 'admin@levush.com' },
    });
    assert.equal(r.status, 403);
  });

  test('GET /api/orders/mine → 401 without a token', async () => {
    assert.equal((await call('GET', '/api/orders/mine')).status, 401);
  });

  test('GET /api/me reports a customer token as customer, not admin', async () => {
    const r = await call('GET', '/api/me', { token: tokenFor('cust-3', 'shopper3@example.com') });
    assert.equal((await r.json()).role, 'customer');
  });
});

describe('Exceptional conditions (A10): malformed ids must not crash the server', () => {
  for (const orderId of ['', 'a/b', 'LV-AAAA/BBBB', '..', '__x__']) {
    test(`POST /api/reviews/status with orderId ${JSON.stringify(orderId)} → 404, server stays up`, async () => {
      const r = await call('POST', '/api/reviews/status', { body: { orderId, phone: '0241234567' } });
      assert.equal(r.status, 404);
      assert.equal((await call('GET', '/api/health')).status, 200);
    });
  }

  test('an async handler that throws becomes a safe 500 (no stack trace)', async () => {
    const express = (await import('express')).default;
    const { Router } = await import('../src/lib/router.js');
    const mini = express();
    const router = Router();
    router.get('/boom', async () => {
      throw new Error('internal detail: db password is hunter2');
    });
    mini.use(router);
    mini.use((_e: unknown, _q: express.Request, res: express.Response, _n: express.NextFunction) => res.status(500).json({ error: 'Something went wrong.' }));
    const s = mini.listen(0);
    await new Promise((r) => s.once('listening', r));
    const res = await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}/boom`);
    const text = await res.text();
    s.close();
    assert.equal(res.status, 500);
    assert.ok(!text.includes('hunter2') && !text.includes('at '), 'error details leaked');
  });
});

describe('Input hygiene (A05 / API4)', () => {
  test('malformed JSON → 400 without internals', async () => {
    const r = await call('POST', '/api/messages', { raw: '{"name": ' });
    assert.equal(r.status, 400);
    const text = await r.text();
    assert.ok(!/SyntaxError|node_modules|at /.test(text), 'parser internals leaked');
  });

  test('oversized body on a public endpoint → 413', async () => {
    const r = await call('POST', '/api/messages', { body: { name: 'x', email: 'a@b.co', message: 'x'.repeat(200_000) } });
    assert.equal(r.status, 413);
  });

  test('POST /api/orders rejects a malformed Idempotency-Key → 400 before touching data', async () => {
    const r = await call('POST', '/api/orders', { body: { items: [] }, headers: { 'Idempotency-Key': 'bad key!' } });
    assert.equal(r.status, 400);
  });

  test('order tracking rejects malformed order numbers → 400', async () => {
    const r = await call('POST', '/api/orders/track', { body: { id: '../../coupons/SECRET', phone: '0241234567' } });
    assert.equal(r.status, 400);
  });
});

describe('Rate limits (API4 / API6)', () => {
  test('coupon guessing → 429 with Retry-After', async () => {
    let last: Response | undefined;
    for (let i = 0; i < 31; i++) last = await call('POST', '/api/coupons/validate', { body: { code: '' } });
    assert.equal(last!.status, 429);
    assert.ok(Number(last!.headers.get('retry-after')) > 0, 'Retry-After missing');
  });

  test('order-number guessing on /track → 429 with Retry-After', async () => {
    let last: Response | undefined;
    for (let i = 0; i < 21; i++) last = await call('POST', '/api/orders/track', { body: { id: 'bad', phone: '1' } });
    assert.equal(last!.status, 429);
    assert.ok(Number(last!.headers.get('retry-after')) > 0, 'Retry-After missing');
  });
});

describe('Headers & CORS (A02 / API8)', () => {
  test('no X-Powered-By banner', async () => {
    const r = await call('GET', '/api/health');
    assert.equal(r.headers.get('x-powered-by'), null);
  });

  test('CORS does not allow an untrusted origin', async () => {
    const r = await call('OPTIONS', '/api/settings', { headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'PUT' } });
    assert.notEqual(r.headers.get('access-control-allow-origin'), 'https://evil.example');
    assert.notEqual(r.headers.get('access-control-allow-origin'), '*');
  });

  test('unknown API routes → JSON 404', async () => {
    const r = await call('GET', '/api/debug');
    assert.equal(r.status, 404);
  });
});
