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
  ctx = await createApp({ DATA_DIR: dir, JWT_SECRET: 'test', AUDIT_PERCENT:0 });
  await new Promise((r) => ctx.server.listen(0, r));
  base = `http://localhost:${ctx.server.address().port}`;
  for (const role of ['admin', 'ngo', 'donor', 'supplier', 'volunteer','auditor'])
    tokens[role] = (await api('/api/auth/login', { body: { email: `${role}@demo.in`, password: 'demo1234' } })).data.token;
});
after(async () => { ctx.io.close(); ctx.server.close(); await ctx.store.close(); await rm(dir, { recursive: true, force: true }); });

async function shipmentAt(lat) {
  const report = { category: 'food', quantity: 10, people: 40, severity: 3, lat, lng: 77.41, name: 'Asha', phone: '9000000000' };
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

  return { need, gift, id, qr, mine };
}

test('full journey: report, verify, donate, order, dispatch, deliver, trace', async () => {
  const { need, gift, id, qr } = await shipmentAt(23.25);
  async function recordCounts() {
    const camp = (await api(`/api/track/${need.data.code}`)).data.shipments[0];
    const path = `/api/shipments/${id}/count`;
    assert.equal((await api(path, { role: 'volunteer', body: { side: 'driver', round: camp.round, units: 10 } })).status, 200);
    assert.equal((await api(path, { body: { side: 'camp', round: camp.round, token: camp.token, units: 10 } })).status, 200);
    assert.equal(camp.otp, null);
    return (await api(`/api/track/${need.data.code}`)).data.shipments[0];
  }
  let camp = await recordCounts();
  const deliver = (fields) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ qr, otp: camp.otp, round: camp.round, lat: 23.2501, lng: 77.4101, ...fields })) f.set(k, v);
    f.set('photo', new Blob([png, String(camp.round)], { type: 'image/png' }), 'p.png');
    return api(`/api/shipments/${id}/deliver`, { role: 'volunteer', form: f });
  };
  assert.equal((await deliver({ qr: 'RC:wrong' })).status, 400);
  const far = await deliver({ lat: 23.3 });
  assert.equal(far.data.status, 'flagged');
  assert.equal((await api('/api/shipments/'+id+'/review',{role:'ngo',body:{approve:true,round:camp.round,units:10,note:'Override'}})).status,409);
  await api(`/api/shipments/${id}/review`, { role: 'ngo', body: { approve: false, round: camp.round, note: 'Too far, retry' } });
  await api(`/api/shipments/${id}/claim`, { role: 'volunteer', method: 'POST' });
  camp = await recordCounts();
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

test('two independent counts, partial receipt, restock and final delivery without double spend', async () => {
  const { need, gift, id, qr, mine } = await shipmentAt(24.25);
  const path = `/api/shipments/${id}`;
  const recipient = async () => (await api(`/api/track/${need.data.code}`)).data.shipments[0];
  const donor = async () => (await api(`/api/track/${gift.data.code}`)).data.items[0];
  const camp = await recipient();
  const count = (body, role) => api(path + '/count', { role, body: { round: camp.round, ...body } });
  const driver = { side: 'driver', units: 8 };
  assert.equal((await count(driver, 'donor')).status, 403);
  assert.equal((await count({ ...driver, units: 11 }, 'volunteer')).status, 400);
  assert.equal((await count(driver, 'volunteer')).status, 200);
  assert.equal((await count(driver, 'volunteer')).status, 200);
  assert.equal((await count({ ...driver, units: 9 }, 'volunteer')).status, 409);
  assert.equal((await recipient()).myCount, undefined);
  assert.equal(mine.campKey, undefined);
  const receipt = { side: 'camp', units: 7 };
  assert.equal((await count(receipt)).status, 403);
  const deliver = (c) => {
    const form = new FormData();
    for (const [k, v] of Object.entries({ qr, round: c.round, otp: c.otp, lat: 24.25, lng: 77.41 })) form.set(k, v);
    form.set('photo', new Blob([png, 'kit',String(c.round)], { type: 'image/png' }), 'kit.png');
    return api(path + '/deliver', { role: 'volunteer', form });
  };
  assert.equal((await deliver(camp)).status, 409);
  const alert = role => api(path+'/escalate',{role,body:{round:camp.round}});
  assert.equal((await alert('donor')).status,403);
  assert.equal((await alert('volunteer')).status,200);
  assert.equal((await alert('volunteer')).status,409);
  const pending = async () => (await api('/api/shipments',{role:'ngo'})).data.find(x=>x.id===id).campAlert;
  assert.ok(await pending());
  assert.equal((await donor()).need.delivered,0);
  assert.equal((await count({ ...receipt, token: camp.token })).status, 200);
  assert.equal(await pending(),null);
  assert.equal((await alert('volunteer')).status,409);
  assert.equal((await deliver(await recipient())).data.status, 'flagged');
  assert.equal((await donor()).need.delivered, 0);
  const staff = async () => (await api('/api/shipments', { role: 'ngo' })).data.find(x => x.id === id);
  const photo = (await staff()).proof.photo;
  assert.equal((await fetch(base + photo)).status, 401);
  for (const [role, expected] of [['donor', 403], ['ngo', 200]]) {
    assert.equal((await fetch(base + photo, { headers: { Authorization: 'Bearer ' + tokens[role] } })).status, expected);
  }
  assert.deepEqual((await staff()).balance, { agreed: 7, disputed: 1, due: 2 });
  assert.ok(!JSON.stringify(await donor()).includes(camp.token));
  const review = (units) => api(path + '/review', { role: 'ngo', body: { approve: true, round: camp.round, units, note: 'Checked manifest with camp' } });
  assert.equal((await review(10)).status, 400);
  assert.equal((await review(8)).status,400);
  assert.equal((await review(7)).status, 200);
  assert.equal((await review(7)).status, 409);
  assert.equal((await donor()).need.delivered, 7);
  assert.equal((await staff()).status, 'awaiting_stock');
  assert.equal((await staff()).remaining, 3);
  assert.equal((await api(path + '/restart', { role: 'ngo', body: { round: (await staff()).round } })).status, 200);
  await api(path + '/claim', { role: 'volunteer', method: 'POST' });
  const next = await recipient();
  assert.notEqual(next.token, camp.token);
  assert.equal((await count({ ...receipt, token: camp.token })).status, 403);
  assert.equal((await count(driver, 'volunteer')).status, 409);
  for (const side of ['camp', 'driver']) {
    assert.equal((await count({ side, units: 3, round: next.round, token: next.token }, side === 'driver' ? 'volunteer' : undefined)).status, 200);
  }
  assert.equal((await deliver(await recipient())).data.status, 'verified');
  assert.equal((await deliver(next)).status, 409);
  const result = await donor();
  assert.equal(result.need.delivered, 10);
  assert.equal(result.need.spent, 5000);
  assert.equal(result.need.ordered, 10);
  assert.equal(result.shipments[0].remaining, 0);
});

test('counts partition the outstanding units for every pair up to 20', () => {
  for (let n = 1; n <= 20; n++) for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++) {
    const c = L.reconcile(n, a, b);
    assert.equal(c.agreed + c.disputed + c.due, n);
    assert.deepEqual(c, L.reconcile(n, b, a));
  }
  for (const bad of [-1, 1.5, null, '1', 11]) assert.throws(() => L.reconcile(10, bad, 5));
});

test('the public audit omits donor details and private tracking codes', async () => {
  const gift = await api('/api/donations', { body: { amount: 537, name: 'Private donor 123' } });
  const ledger = (await api('/api/ledger')).data;
  assert.equal(ledger.check.ok, true);
  assert.ok(!JSON.stringify(ledger).includes(gift.data.code));
  assert.ok(!JSON.stringify(ledger).includes('Private donor 123'));
  assert.equal((await api('/api/track/' + gift.data.code)).data.amount, 537);
});

test('duplicate SMS reports stay open for staff review without exposing a second code', async () => {
  const body = { Body: 'NEED food 12 12 25.1,75.2 station' };
  await api('/api/sms', { body });
  const repeat = (await api('/api/sms', { body })).data;
  const id = (await api('/api/track/' + repeat.reply.split(' ').at(-1))).data.need.id;
  const find = async role => (await api('/api/needs', { role })).data.find(n => n.id === id);
  assert.ok((await find('ngo')).possibleDuplicate);
  assert.equal((await find()).possibleDuplicate, undefined);
});

test('delivery evidence limits at 499, 500 and 501 m, missing photo, incorrect code and wrong QR', async () => {
  const previous=tokens.volunteer;
  tokens.volunteer=(await api('/api/auth/register',{body:{name:'GPS test',email:'gps@test.in',password:'gps-test-123',role:'volunteer'}})).data.token;
  const cases = [
    ['near', 499, 'verified'], ['edge', 500, 'verified'], ['outside', 501, 'flagged'],
    ['no photo', 15, 'flagged'], ['wrong code', 15, 'flagged'], ['wrong QR', 15, 'rejected'],
  ];
  for (const [i, [label, metres, expected]] of cases.entries()) {
    const lat = 21 + i / 10;
    const { need, id, qr } = await shipmentAt(lat);
    const camp = async () => (await api(`/api/track/${need.data.code}`)).data.shipments[0];
    const { token, round } = await camp();
    for (const side of ['driver', 'camp']) {
      const result = await api(`/api/shipments/${id}/count`, {
        role: side === 'driver' ? 'volunteer' : undefined, body: { side, token, round, units: 10 },
      });
      assert.equal(result.status, 200);
    }
    const form = new FormData();
    form.set('lat', lat + metres * 180 / (Math.PI * 6371000));
    form.set('lng', 77.41);
    form.set('round', round);
    form.set('qr', label === 'wrong QR' ? 'wrong' : qr);
    form.set('otp', label === 'wrong code' ? '0000' : (await camp()).otp);
    if (label !== 'no photo') form.set('photo', new Blob([png, label], { type: 'image/png' }), 'kit.png');
    const response = await api(`/api/shipments/${id}/deliver`, { role: 'volunteer', form });
    assert.equal(response.status === 400 ? 'rejected' : response.data.status, expected, label);
  }
  tokens.volunteer=previous;
});

test('18 demo exercises have separate teams and preserve stock across pickup, receipt and cancellation', async () => {
  const regions = (await api('/api/regions')).data;
  assert.equal(regions.length, 18);
  assert.equal(regions.reduce((s,r)=>s+r.count,0),54);
  const region = async () => (await api('/api/regions/bhopal')).data;
  const start = await region();
  const [first,second] = start.team.filter(u=>u.role==='volunteer');
  for (const u of start.team) {
    const result = await api('/api/auth/login',{body:{email:u.email,password:'demo1234'}});
    assert.equal(result.status,200);
    tokens[u.id]=result.data.token;
  }
  const ngo = start.team.find(u=>u.role==='ngo').id;
  assert.deepEqual(start.proposals.map(m=>m.qty),[60,20]);
  const send = (role,action,body) => api('/api/regions/bhopal/moves',{role,body:{action,...body}});
  const order = {...start.proposals[0],volunteerId:first.id};
  assert.equal((await send('donor','reserve',order)).status,403);
  const results = await Promise.all([send(ngo,'reserve',order),send(ngo,'reserve',order)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const id = results.find(r=>r.status===200).data.id;
  assert.equal((await send(second.id,'pickup',{id})).status,403);
  assert.equal((await send(first.id,'pickup',{id})).status,200);
  assert.equal((await send(first.id,'receive',{id,qty:60})).status,403);
  assert.equal((await send(ngo,'receive',{id,qty:59})).status,409);
  assert.equal((await send(ngo,'receive',{id,qty:60})).status,200);
  assert.equal((await send(ngo,'receive',{id,qty:60})).status,409);
  const afterMove = await region();
  assert.deepEqual(afterMove.camps.map(c=>c.stock),[120,150,100]);
  assert.equal(afterMove.totals.transferred,60);
  assert.equal(afterMove.totals.spent,start.totals.spent);
  const next = {...afterMove.proposals[0],volunteerId:second.id};
  const reserve = async () => (await send(ngo,'reserve',next)).data.id;
  assert.equal((await send(ngo,'cancel',{id:await reserve()})).status,200);
  const retry = await reserve();
  await send(second.id,'pickup',{id:retry});
  assert.equal((await send(ngo,'return',{id:retry})).status,200);
  assert.deepEqual((await region()).inventory,afterMove.inventory);
  const loss = {id:await reserve(),qty:18,reason:'Two kits destroyed'};
  assert.equal((await send(ngo,'record_loss',loss)).status,409);
  await send(second.id,'pickup',{id:loss.id});
  assert.equal((await send(second.id,'record_loss',loss)).status,403);
  assert.equal((await send(ngo,'record_loss',{...loss,reason:''})).status,400);
  assert.equal((await send(ngo,'record_loss',loss)).status,200);
  assert.equal((await send(ngo,'record_loss',loss)).status,409);
  const end=await region();
  assert.deepEqual(end.camps.map(c=>c.stock),[100,150,118]);
  assert.equal(end.inventory[2].short,2);
  assert.equal(end.totals.transferred,78);
  assert.equal(end.totals.lost,2);
  assert.equal(ctx.store.db.ledger.at(-1).data.lost,2);
});

test('direct mode ignores forwarded IPs, Render trusts just the nearest hop',async()=>{
  assert.equal(ctx.app.get('trust proxy fn')('127.0.0.1',0),false);
  const tmp=await mkdtemp(path.join(tmpdir(),'rc-proxy-'));
  const render=await createApp({DATA_DIR:tmp,RENDER:'true'});
  try {
    const trust=render.app.get('trust proxy fn');
    assert.equal(trust('127.0.0.1',0),true);
    assert.equal(trust('127.0.0.1',1),false);
  } finally {render.io.close();await render.store.close();await rm(tmp,{recursive:true,force:true});}
});

test('judge exercise rejects eight, accepts seven and changes no records',async()=>{
  const before=JSON.stringify(ctx.store.db);
  assert.equal((await api('/api/judge',{body:{units:8}})).status,400);
  assert.deepEqual((await api('/api/judge',{body:{units:7}})).data,{accepted:7,remaining:3,spent:5000});
  assert.equal(JSON.stringify(ctx.store.db),before);
});

test('camp concern holds credit until an independent role checks the count exactly once',async()=>{
  const {need,id,qr,gift}=await shipmentAt(27.3);
  const path='/api/shipments/'+id;
  const camp=async()=> (await api('/api/track/'+need.data.code)).data.shipments[0];
  const donor=async()=> (await api('/api/track/'+gift.data.code)).data.items[0].need.delivered;
  const {token,round}=await camp();
  assert.equal((await api(path+'/concern',{body:{round}})).status,403);
  assert.equal((await api(path+'/concern',{body:{token,round}})).status,200);
  for(const side of ['camp','driver'])assert.equal((await api(path+'/count',{role:side==='driver'?'volunteer':undefined,body:{side,token,round,units:10}})).status,200);
  const form=new FormData();
  for(const [k,v] of Object.entries({qr,round,lat:27.3,lng:77.41,otp:(await camp()).otp}))form.set(k,v);
  form.set('photo',new Blob([png,'audit'],{type:'image/png'}),'audit.png');
  assert.equal((await api(path+'/deliver',{role:'volunteer',form})).data.status,'audit_pending');
  assert.equal(await donor(),0);
  const pending=(await api('/api/audits',{role:'auditor'})).data.find(s=>s.id===id);
  assert.ok(pending.reasons.some(x=>x.startsWith('Camp requested')));
  assert.ok(!JSON.stringify(pending).includes(token));
  const sign=(role,checked)=>api('/api/audits/'+id,{role,body:{round,checked,accept:true}});
  for(const role of ['volunteer','admin','ngo','donor'])assert.equal((await sign(role,10)).status,403);
  assert.equal((await sign('auditor',9)).status,400);
  assert.equal((await sign('auditor',10)).status,200);
  assert.equal((await sign('auditor',10)).status,409);
  assert.equal(await donor(),10);
});

test('returning a sampled shipment credits nothing and requires another review',async()=>{
  const [item]=(await api('/api/audits',{role:'auditor'})).data;
  assert.equal((await api('/api/audits/'+item.id,{role:'auditor',body:{round:item.round,accept:false}})).data.status,'awaiting_stock');
  const s=ctx.store.get('shipments',item.id);
  assert.equal(s.concern,true);
  assert.equal(ctx.store.get('needs',s.needId).delivered,0);
});
