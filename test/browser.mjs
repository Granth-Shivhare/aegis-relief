import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.js';
import { createRequire } from 'node:module';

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
  await new Promise((r) => ctx.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${ctx.server.address().port}`;
  for (const role of ['admin', 'ngo', 'donor', 'supplier', 'volunteer'])
    tokens[role] = (await api('/api/auth/login', { body: { email: `${role}@demo.in`, password: 'demo1234' } })).data.token;
});
after(async () => { ctx.io.close(); ctx.server.close(); await ctx.store.close(); await rm(dir, { recursive: true, force: true }); });

test('full journey: report, verify, donate, order, dispatch, deliver, trace', async () => {
  const report = { place:'Camp A', category: 'food', quantity: 10, people: 40, severity: 3, lat: 23.25, lng: 77.41, name: 'Asha', phone: '9000000000' };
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

  const {chromium} = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({channel:'chrome',headless:true});
  const errors=[];
  async function pageFor(role, route, width=1100) {
    const page = await browser.newPage({viewport:{width,height:950},deviceScaleFactor:1.5});
    page.on('pageerror', e=>{errors.push(e.message);console.error(e.message)});
    page.setDefaultTimeout(6000);
    if (role) {
      const ses=(await api('/api/auth/login',{body:{email:role+'@demo.in',password:'demo1234'}})).data;
      await page.addInitScript(s=>localStorage.setItem('rc-session',JSON.stringify(s)),ses);
    }
    await page.goto(base+route,{waitUntil:'domcontentloaded'});
    return page;
  }
  try {
    const camp=await pageFor(null,'/track/'+need.data.code,390);
    const driver=await pageFor('volunteer','/dashboard');
    const ngo=await pageFor('ngo','/dashboard');
    const donor=await pageFor(null,'/track/'+gift.data.code);
    const walk=await pageFor(null,'/walkthrough',390);
    await walk.getByText('Simulate accepting only the agreed count').click();
    await walk.getByText(/Outstanding 3/).waitFor();
    assert.equal(await walk.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await walk.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await walk.context().setOffline(true);
    await walk.goto(base+'/report');
    await walk.getByText('Drinking water',{exact:true}).first().waitFor({state:'attached'});
    await walk.context().setOffline(false);
    for (const [page,units] of [[camp,'7'],[driver,'8']]) {
      await page.getByText('Save count',{exact:true}).waitFor();
      await page.context().setOffline(true);
      await page.getByLabel(/Units you/).fill(units);
      await page.getByText('Save count',{exact:true}).click();
      await page.getByText(/Count saved on this device/).waitFor();
      await page.context().setOffline(false);
      await page.getByText(/Your count/).waitFor();
    }
    const otp = (await camp.getByText(/^\d{4}$/).innerText()).trim();
    await driver.getByLabel('QR text').fill(qr);
    await driver.getByLabel(/4-digit/).fill(otp);
    await driver.getByLabel(/Photo of/).setInputFiles({name:'kit.png',mimeType:'image/png',buffer:png});
    await driver.getByLabel(/pretend/).check();
    await driver.getByText('Confirm delivery',{exact:true}).click();
    await ngo.getByText('View photo', {exact:true}).first().click();
    await ngo.getByAltText('Evidence for this review').waitFor();
    await ngo.locator('article').filter({hasText:'Volunteer reported 8.'}).getByLabel('Reason (public)').fill('Camp lead confirmed seven kits');
    await ngo.getByText('Confirm 7 units',{exact:true}).click();
    await donor.getByText('7 of 10 family kits delivered').waitFor();
    await ngo.getByText('Release 3 units for pickup').waitFor();
    assert.deepEqual(errors,[]);
  } catch(e) {
    for (const c of browser.contexts())for(const page of c.pages())console.log((await page.locator('body').innerText()).slice(-420));
    throw e;
  } finally { await browser.close(); }
});

test('regional demo in Chrome: simulate, reserve, collect, confirm and export',async()=>{
  const {chromium}=createRequire(import.meta.url)('playwright');
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const p=await browser.newPage({viewport:{width:390,height:844}});
    p.setDefaultTimeout(6500);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const button=name=>p.getByRole('button',{name});
    const checkWidth=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.goto(base+'/operations');
    await p.getByText('Food kit simulator').waitFor();
    await checkWidth();
    await p.getByLabel('Road to the school').check();
    await p.getByText('School excluded',{exact:false}).waitFor();
    await button('Reset').click();
    await button('Team & transfers').click();
    await checkWidth();
    await button(/NGO · Bhopal/).click();
    await button('Reserve 60 kits').click();
    await p.getByText(/reserved · Asha/).waitFor();
    await button(/volunteer · Asha/i).click();
    await button('Pick up kits').click();
    await p.getByText(/moving · Asha/).waitFor();
    await button(/NGO · Bhopal/).click();
    await p.getByLabel('Received quantity').fill('58');
    await button('Confirm receipt').click();
    await p.getByText(/Count mismatch/).waitFor();
    await p.getByLabel('Received quantity').fill('60');
    await button('Confirm receipt').click();
    await p.getByText(/60 kits received/).waitFor();
    await button('Sponsor report').click();
    const download=p.waitForEvent('download');
    await button('CSV').click();
    const file=await download;
    assert.equal(file.suggestedFilename(),'AegisRelief-bhopal-demo.csv');
    const {readFile}=await import('node:fs/promises');
    assert.match(await readFile(await file.path(),'utf8'),/School camp","60","received"/);
    await checkWidth();
    await p.getByLabel('Exercise location').selectOption('indore');
    await p.getByText('Indore sponsor report').waitFor();
    await p.goto(base+'/practice');
    for (const mode of ['messages','assisted']) {
      await button('Start '+mode+' set').click();
      for (let i=0;i<10;i++) {
        assert.equal(await p.locator('form dd').count(),0);
        assert.equal(await p.getByText('Agreed',{exact:true}).count(),0);
        const a=await p.getByText(/Volunteer handed over/).innerText();
        const b=await p.getByText(/Camp received/).innerText();
        const qty=Math.min(+a.match(/\d+/)[0],+b.match(/\d+/)[0]);
        await p.getByLabel('Agreed quantity').fill(String(qty));
        await button('Submit count').click();
      }
    }
    await button('Download anonymous CSV').waitFor();
    assert.equal(await p.getByText(/10\/10 correct/).count(),2);
    await checkWidth();
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
