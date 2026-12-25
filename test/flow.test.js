import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.js';
import * as L from '../server/logic.js';

let base, ctx, dir;
const tokens = {};
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function api(url, { role, body, form, method } = {}) {
  const headers = role ? { Authorization: `Bearer ${tokens[role]}` } : {};
  if (body) headers['Content-Type'] = 'application/json';
  const r = await fetch(base + url, { method: method ?? (body || form ? 'POST' : 'GET'), headers, body: form ?? (body && JSON.stringify(body)) });
  return { status: r.status, data: await r.json() };
}

before(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'rc-'));
  ctx = await createApp({ DATA_DIR: dir, JWT_SECRET: 'test' });
  await new Promise((r) => ctx.server.listen(0, r));
  base = `http://localhost:${ctx.server.address().port}`;
  for (const role of ['admin', 'ngo', 'donor', 'supplier', 'volunteer'])
    tokens[role] = (await api('/api/auth/login', { body: { email: `${role}@demo.in`, password: 'demo1234' } })).data.token;
});
after(async () => { ctx.io.close(); ctx.server.close(); await ctx.store.close(); await rm(dir, { recursive: true, force: true }); });

test('full journey: report, verify, donate, order, dispatch, deliver, trace', async () => {
  const report = { category: 'food', quantity: 10, people: 40, severity: 3, lat: 23.25, lng: 77.41, name: 'Asha', phone: '9000000000' };
  const need = await api('/api/needs', { body: report });
  assert.equal(need.status, 201);
  assert.equal((await api('/api/needs', { body: report })).status, 409, 'duplicate is caught');

  const pub = (await api('/api/needs')).data.find((n) => n.id === need.data.id);
  assert.ok(!('reporter' in pub) && !('code' in pub), 'no private fields in public list');

  assert.equal((await api(`/api/needs/${need.data.id}/verify`, { role: 'donor', body: {} })).status, 403);
  assert.equal((await api(`/api/needs/${need.data.id}/verify`, { role: 'ngo', body: { unitCost: 500 } })).status, 200);

  const gift = await api('/api/donations', { role: 'donor', body: { amount: 5000, needId: need.data.id } });
  assert.equal(gift.status, 201);

  const supplier = (await api('/api/suppliers', { role: 'ngo' })).data[0].id;
  const order = await api('/api/shipments', { role: 'ngo', body: { needId: need.data.id, supplierId: supplier, qty: 10 } });
  assert.equal(order.status, 201);
  const id = order.data.id;
  await api(`/api/shipments/${id}/dispatch`, { role: 'supplier', method: 'POST' });
  const qr = (await api(`/api/shipments/${id}/qr`, { role: 'supplier' })).data.text;
  await api(`/api/shipments/${id}/claim`, { role: 'volunteer', method: 'POST' });
  const mine = (await api('/api/shipments', { role: 'volunteer' })).data.find((s) => s.id === id);
  assert.ok(!('otp' in mine), 'volunteer never receives the recipient code');

  const otp = (await api(`/api/track/${need.data.code}`)).data.shipments[0].otp;
  const deliver = (fields) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ qr, otp, lat: 23.2501, lng: 77.4101, ...fields })) f.set(k, v);
    f.set('photo', new Blob([png], { type: 'image/png' }), 'p.png');
    return api(`/api/shipments/${id}/deliver`, { role: 'volunteer', form: f });
  };
  assert.equal((await deliver({ qr: 'RC:wrong' })).status, 400);
  const far = await deliver({ lat: 23.3 });
  assert.equal(far.data.status, 'flagged');
  await api(`/api/shipments/${id}/review`, { role: 'ngo', body: { approve: false, note: 'Too far, retry' } });
  await api(`/api/shipments/${id}/claim`, { role: 'volunteer', method: 'POST' });
  assert.equal((await deliver({})).data.status, 'verified');

  const trace = (await api(`/api/track/${gift.data.code}`)).data;
  assert.equal(trace.items[0].need.status, 'delivered');
});

test('goods pledges cannot exceed what is still needed', async () => {
  const need = (await api('/api/needs')).data.find((n) => n.openUnits > 0 && n.status === 'verified');
  const over = await api('/api/pledges', { body: { needId: need.id, qty: need.openUnits + 1, contact: 'a@b.in' } });
  assert.equal(over.status, 400);
  assert.equal((await api('/api/pledges', { body: { needId: need.id, qty: 1, contact: 'a@b.in' } })).status, 201);
});

test('ledger detects tampering and recovers', async () => {
  assert.equal((await api('/api/ledger')).data.check.ok, true);
  assert.equal((await api('/api/admin/tamper', { role: 'admin', method: 'POST' })).data.check.ok, false);
  assert.equal((await api('/api/admin/tamper', { role: 'admin', method: 'POST' })).data.check.ok, true);
});

test('NGO accounts wait for approval; bad input is refused', async () => {
  const r = await api('/api/auth/register', { body: { email: 'x@y.in', password: 'longenough', role: 'ngo' } });
  assert.equal(r.data.pending, true);
  assert.equal((await api('/api/auth/login', { body: { email: 'x@y.in', password: 'longenough' } })).status, 403);
  assert.equal((await api('/api/auth/register', { body: { email: 'z@y.in', password: 'longenough', role: 'admin' } })).status, 400);
  assert.equal((await api('/api/donations', { body: { amount: -5 } })).status, 400);
  assert.equal((await api('/api/needs', { body: { category: 'food', quantity: 1, people: 1, severity: 1 } })).status, 400);
});

test('SOS is never refused as duplicate, goes straight to volunteers; private data stays private', async () => {
  const sos = { category: 'rescue', quantity: 1, people: 2, severity: 4, lat: 22, lng: 78, phone: '9111111111' };
  const a = await api('/api/needs', { body: sos });
  assert.equal((await api('/api/needs', { body: sos })).status, 201);
  await api(`/api/needs/${a.data.id}/verify`, { role: 'ngo', body: {} });
  const sent = await api('/api/shipments', { role: 'ngo', body: { needId: a.data.id, qty: 1 } });
  assert.equal(sent.data.status, 'dispatched');
  await api(`/api/needs/${a.data.id}/confirm`, { method: 'POST' });
  const pub = JSON.stringify([(await api('/api/needs')).data, (await api('/api/ledger')).data]);
  for (const secret of ['9111111111', 'confirmedBy', '/uploads/', '"otp"', a.data.code]) assert.ok(!pub.includes(secret), secret);
});

test('SMS reports and routing rules', async () => {
  assert.equal((await api('/api/sms', { body: { Body: 'NEED water 200 40 26.5,92.1 school', From: '+91900' } })).data.ok, true);
  assert.equal((await api('/api/sms', { body: { Body: 'hello' } })).data.ok, false);
  const order = L.routeOrder({ lat: 0, lng: 0 }, [{ lat: 3, lng: 0 }, { lat: 1, lng: 0 }, { lat: 2, lng: 0 }]);
  assert.deepEqual(order.map((s) => s.lat), [1, 2, 3]);
});

test('health endpoint, security headers, and role/auth enforcement', async () => {
  const res = await fetch(base + '/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.ok(res.headers.get('permissions-policy'));
  const health = await res.json();
  assert.equal(health.status, 'ok');
  assert.equal(health.service, 'reliefchain-api');

  assert.equal((await api('/api/admin/tamper', { method: 'POST' })).status, 401, 'unauthenticated blocked');
  assert.equal((await api('/api/admin/tamper', { role: 'donor', method: 'POST' })).status, 403, 'wrong role blocked');
  assert.equal((await api('/api/shipments', { role: 'donor' })).status, 403, 'donor cannot access shipments');
});
