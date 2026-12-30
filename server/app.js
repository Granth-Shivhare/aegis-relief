import { screen, decision } from './audit.js';
import { installRegions } from './regions.js';
import { reviewRisk } from './operations.js';
import express from 'express';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import QRCode from 'qrcode';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { randomUUID, randomBytes, randomInt, createHmac, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createStore } from './store.js';
import { createEntry, verifyChain, sha256 } from './ledger.js';
import { liveAlerts } from './feeds.js';
import { anchorHead, anchorEnabled } from './anchor.js';
import { seedDemo, seedRegions, DEMO_PASSWORD } from './seed.js';
import * as L from './logic.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = (p) => `${p}-${randomBytes(5).toString('hex').toUpperCase()}`;
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const clean = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const int = (v, min, max, name) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) fail(400, `${name} must be a whole number from ${min} to ${max}.`);
  return n;
};
const coord = (lat, lng) => {
  const p = { lat: Number(lat), lng: Number(lng) };
  if (lat === '' || lng === '' || lat == null || lng == null || !(Math.abs(p.lat) <= 90) || !(Math.abs(p.lng) <= 180))
    fail(400, 'Add a location: use your GPS or tap the map.');
  return p;
};

export async function createApp(env = process.env) {
  const demo = env.DEMO_MODE !== 'false';
  const dataDir = env.DATA_DIR || path.join(ROOT, 'data');
  const secret = env.JWT_SECRET || randomBytes(32).toString('hex'); // random secret = sign-ins reset on restart
  const razorpay = env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET;
  const store = await createStore({ dir: dataDir, mongoUri: env.MONGODB_URI });
  const { db } = store;
  const uploads = path.join(dataDir, 'uploads');
  await mkdir(uploads, { recursive: true });

  const app = express();
  // Direct connections ignore forwarded addresses. Render terminates the public connection.
  const hops = env.TRUST_PROXY_HOPS ?? (env.RENDER === 'true' ? '1' : '0');
  if (!/^[0-9]$/.test(String(hops))) throw new Error('TRUST_PROXY_HOPS must be 0–9');
  app.set('trust proxy', Number(hops));
  const server = createServer(app);
  const io = new Server(server);
  const changed = (message) => io.emit('change', { message });

  const log = (type, data) => store.put('ledger', createEntry(db.ledger, type, data));

  /* ---------- core operations ---------- */
  function addNeed(input, source) {
    const cat = L.CATEGORIES[input.category];
    if (!cat) fail(400, 'Choose what is needed.');
    const need = {
      id: randomUUID(), code: code('ND'), campaignId: input.campaignId || null, category: input.category,
      quantity: int(input.quantity, 1, 1_000_000, 'Quantity'), people: int(input.people, 1, 1_000_000, 'People affected'),
      severity: int(input.severity, 1, 4, 'Severity'),
      vulnerable: [].concat(input.vulnerable ?? []).filter((v) => L.VULNERABLE.includes(v)),
      ...coord(input.lat, input.lng),
      place: clean(input.place, 120), description: clean(input.description, 500),
      reporter: { name: clean(input.name, 80), phone: clean(input.phone, 20) },
      source, createdAt: Date.now(), verified: false, rejected: false, confirmations: 0,
      unitCost: cat.unitCost, raised: 0, spent: 0, pledged: 0, pledgeShipped: 0, ordered: 0, delivered: 0,
    };
    store.put('needs', need);
    log('NEED_REPORTED', { need: need.id, category: need.category, quantity: need.quantity, people: need.people, source });
    return need;
  }

  function applySplit(split) {
    for (const s of split) {
      const n = store.get('needs', s.needId);
      n.raised += s.amount;
      store.put('needs', n);
    }
  }

  function donate({ amount, name, donorId = null, needId = null, campaignId = null, mode, paymentRef = null }) {
    const { split, pooled } = L.allocate(amount, db.needs, needId, campaignId);
    applySplit(split);
    const d = { id: randomUUID(), code: code('DN'), donorId, donorName: name, amount, allocations: split, pooled, campaignId, mode, paymentRef, createdAt: Date.now() };
    store.put('donations', d);
    log('DONATION', { reference: d.id, amount, mode });
    for (const s of split) log('MATCHED', { reference: d.id, need: s.needId, amount: s.amount });
    return d;
  }

  /** Money waiting in the pool flows to needs as soon as they are verified. */
  function drainPool() {
    for (const d of db.donations.filter((x) => x.pooled > 0)) {
      const { split, pooled } = L.allocate(d.pooled, db.needs, null, d.campaignId);
      if (!split.length) continue;
      applySplit(split);
      d.allocations.push(...split);
      d.pooled = pooled;
      store.put('donations', d);
      for (const s of split) log('MATCHED', { reference: d.id, need: s.needId, amount: s.amount });
    }
  }

  if (!db.users.length) {
    if (demo) seedDemo({ store, addNeed, donate, log });
    else {
      if (!env.ADMIN_EMAIL || (env.ADMIN_PASSWORD?.length ?? 0) < 10) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (10+ characters) for the first run.');
      store.put('users', { id: randomUUID(), role: 'admin', name: 'Administrator', email: env.ADMIN_EMAIL.toLowerCase(), passHash: bcrypt.hashSync(env.ADMIN_PASSWORD, 12), approved: true });
    }
  }

  const auditPercent=Number(env.AUDIT_PERCENT ?? 10);
  if(!Number.isInteger(auditPercent)||auditPercent<0||auditPercent>100) throw Error('Invalid AUDIT_PERCENT');
  if(demo && !db.users.some(u=>u.email==='auditor@demo.in'))
    store.put('users',{id:randomUUID(),role:'auditor',name:'Demo auditor',email:'auditor@demo.in',
      passHash:bcrypt.hashSync(DEMO_PASSWORD,10),approved:true,demo:true});
  if (demo) seedRegions({ store, addNeed, donate, log });

  /* ---------- views (what each audience may see) ---------- */
  const publicNeed = (n, exact = false) => {
    const { score, parts } = L.priority(n);
    const { reporter, code: secretCode, lat, lng, photo, possibleDuplicate, confirmedBy, ...rest } = n;
    return {
      ...rest,
      ...(exact && photo ? { photo } : {}),
      // Public maps show roughly 1 km precision so households cannot be singled out.
      lat: exact ? lat : Math.round(lat * 100) / 100,
      lng: exact ? lng : Math.round(lng * 100) / 100,
      label: L.CATEGORIES[n.category].label, unit: L.CATEGORIES[n.category].unit,
      score, parts, urgency: L.urgency(score), status: L.needStatus(n),
      target: L.target(n), gap: L.fundingGap(n), openUnits: L.openUnits(n),
    };
  };
  const remaining = (s) => s.qty - (s.confirmed ?? (s.status === 'verified' ? s.qty : 0));
  const balance = (s) => s.counts?.driver != null && s.counts?.camp != null && remaining(s) > 0
    ? L.reconcile(remaining(s), s.counts.driver, s.counts.camp) : null;
  const shipmentView = (s, user) => {
    const n = store.get('needs', s.needId);
    const staff = ['ngo', 'admin'].includes(user.role);
    const { otp, qrToken, proof, counts, campKey, auditHistory, audit, concern, ...rest } = s;
    const assigned = s.volunteerId === user.id && s.status === 'in_transit';
    return {
      ...rest, need: { ...publicNeed(n, staff || assigned), ...(!staff ? { photo: undefined } : {}) },
      remaining: remaining(s), round: s.round ?? 1,
      ...(assigned && !staff ? { myCount: counts?.driver } : {}),
      ...(staff ? { counts, auditReasons:audit?.reasons, risk: reviewRisk(proof), balance: balance(s) } : {}),
      supplierName: store.get('users', s.supplierId)?.name ?? (s.fromPledge ? 'donated goods' : 'direct rescue dispatch'),
      volunteerName: store.get('users', s.volunteerId)?.name ?? null,
      ...(staff ? { proof, contact: n.reporter } : {}),
      ...(assigned ? { contact: n.reporter } : {}),
    };
  };

  /* ---------- middleware ---------- */
  app.disable('x-powered-by');
  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(self), geolocation=(self), microphone=(self)',
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    });
    next();
  });
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'reliefchain-api',
      storage: store.backend,
      demo,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '20kb' }));

  const hits = new Map();
  const limit = (name, max, ms = 10 * 60_000) => (req, res, next) => {
    const key = `${name}:${req.ip}`;
    const now = Date.now();
    const list = (hits.get(key) ?? []).filter((t) => now - t < ms);
    if (list.length >= max) return res.status(429).json({ error: 'Too many requests. Wait a few minutes and try again.' });
    hits.set(key, [...list, now]);
    next();
  };

  const userFrom = (req) => {
    try {
      const { sub } = jwt.verify((req.headers.authorization ?? '').replace('Bearer ', ''), secret);
      const user = store.get('users', sub);
      return !demo && user?.demo ? null : user;
    } catch { return null; }
  };
  const auth = (...roles) => (req, res, next) => {
    req.user = userFrom(req);
    if (!req.user) return res.status(401).json({ error: 'Please sign in.' });
    if (!req.user.approved) return res.status(403).json({ error: 'Your account is waiting for admin approval.' });
    if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ error: 'Your role cannot do this.' });
    next();
  };

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 1 } });
  async function savePhoto(file) {
    if (!file) return null;
    const b = file.buffer;
    const ext = b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : b.subarray(1, 4).toString() === 'PNG' ? 'png' : b.subarray(8, 12).toString() === 'WEBP' ? 'webp' : null;
    if (!ext) fail(400, 'Photo must be a JPEG, PNG or WebP image.');
    const hash = sha256(b);
    const name = randomBytes(16).toString('hex');
    if (env.CLOUDINARY_URL) {
      const { v2: cloud } = await import('cloudinary');
      const r = await cloud.uploader.upload(`data:image/${ext};base64,${b.toString('base64')}`, { folder: 'reliefchain', public_id: name });
      return { url: r.secure_url, hash };
    }
    await writeFile(path.join(uploads, `${name}.${ext}`), b);
    return { url: `/uploads/${name}.${ext}`, hash };
  }
  app.use('/uploads', auth('ngo', 'admin'), (_req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
  }, express.static(uploads, { fallthrough: false }));

  /* ---------- auth ---------- */
  const session = (u) => ({ token: jwt.sign({ sub: u.id }, secret, { expiresIn: '12h' }), user: { id: u.id, name: u.name, role: u.role, email: u.email, region: u.region } });

  app.post('/api/auth/register', limit('register', 10), (req, res) => {
    const email = clean(req.body.email, 120).toLowerCase();
    const password = String(req.body.password ?? '');
    const role = req.body.role;
    if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Enter a valid email address.');
    if (password.length < 8 || password.length > 72) fail(400, 'Password must be 8 to 72 characters.');
    if (!['donor', 'volunteer', 'ngo', 'supplier', 'auditor'].includes(role)) fail(400, 'Choose a role.');
    if (db.users.some((u) => u.email === email)) fail(409, 'That email already has an account. Sign in instead.');
    const user = store.put('users', {
      id: randomUUID(), name: clean(req.body.name, 80) || email, email, role,
      passHash: bcrypt.hashSync(password, 10), approved: !['ngo', 'supplier', 'auditor'].includes(role),
    });
    changed('New account registered');
    res.status(201).json(user.approved ? session(user) : { pending: true });
  });

  app.post('/api/auth/login', limit('login', 100), (req, res) => {
    const u = db.users.find((x) => x.email === clean(req.body.email, 120).toLowerCase());
    if (!u || (!demo && u.demo) || !bcrypt.compareSync(String(req.body.password ?? ''), u.passHash)) fail(401, 'Email or password is wrong.');
    if (!u.approved) fail(403, 'Your account is waiting for admin approval.');
    res.json(session(u));
  });

  if (demo) installRegions({ app, store, auth, log, changed, fail, limit });

  /* ---------- public data ---------- */
  app.get('/api/config', (req, res) => res.json({
    demo, demoPassword: demo ? DEMO_PASSWORD : null, payments: razorpay ? 'razorpay' : demo ? 'demo' : 'off',
    categories: L.CATEGORIES, vulnerable: L.VULNERABLE, geofence: L.GEOFENCE_METRES, anchor: anchorEnabled(env),
  }));
  app.get('/api/needs', (req, res) => {
    const u = userFrom(req);
    const staff = !!u?.approved && ['ngo', 'admin'].includes(u.role);
    res.json(db.needs.filter((n) => !n.rejected).map((n) => ({ ...publicNeed(n, staff), ...(staff ? { reporter: n.reporter, possibleDuplicate: n.possibleDuplicate } : {}) })).sort((a, b) => b.score - a.score));
  });
  app.get('/api/campaigns', (req, res) => res.json(db.campaigns.map((c) => {
    const needs = db.needs.filter((n) => n.campaignId === c.id && n.verified && !n.rejected);
    return { ...c, needs: needs.length, target: needs.reduce((a, n) => a + L.target(n), 0), raised: needs.reduce((a, n) => a + n.raised, 0), people: needs.reduce((a, n) => a + n.people, 0) };
  })));
  app.get('/api/alerts', async (req, res) => res.json(await liveAlerts()));

  app.get('/api/stats', (req, res) => {
    const live = db.needs.filter((n) => !n.rejected);
    const done = db.shipments.filter((s) => s.status === 'verified');
    const hours = done.map((s) => (s.deliveredAt - store.get('needs', s.needId).createdAt) / 3.6e6).sort((a, b) => a - b);
    res.json({
      raised: db.donations.reduce((a, d) => a + d.amount, 0),
      pooled: db.donations.reduce((a, d) => a + d.pooled, 0),
      needs: live.length,
      people: live.filter((n) => n.verified).reduce((a, n) => a + n.people, 0),
      deliveries: done.length,
      flagged: db.shipments.filter((s) => s.status === 'flagged').length,
      medianHours: hours.length ? Math.round(hours[Math.floor(hours.length / 2)] * 10) / 10 : null,
      byCategory: Object.entries(L.CATEGORIES).filter(([, c]) => c.unitCost).map(([k, c]) => {
        const ns = live.filter((n) => n.category === k && n.verified);
        return { name: c.label, raised: ns.reduce((a, n) => a + n.raised, 0), gap: ns.reduce((a, n) => a + L.fundingGap(n), 0) };
      }),
      byStatus: ['reported', 'verified', 'funded', 'in_transit', 'delivered'].map((s) => ({ name: s.replace('_', ' '), count: live.filter((n) => L.needStatus(n) === s).length })),
    });
  });

  app.get('/api/ledger', (_req, res) => {
    // Old records used private tracking codes. Verify originals but redact the public projection.
    const entries = db.ledger.slice(-200).reverse().map(entry => {
      if (!['MATCHED', 'DONATION', 'GOODS_PLEDGED'].includes(entry.type)) return entry;
      const { code, donor, ...data } = entry.data;
      return code || donor ? { ...entry, data, redacted: true } : entry;
    });
    res.json({ entries, check: verifyChain(db.ledger, db.donations) });
  });

  /* ---------- needs ---------- */
  app.post('/api/needs', limit('report', 60), upload.single('photo'), async (req, res) => {
    const input = req.body;
    const draft = { category: input.category, ...coord(input.lat, input.lng) };
    const dup = draft.category === 'rescue' ? null : L.findDuplicate(db.needs, draft);
    if (dup && input.force !== 'true' && input.force !== true)
      return res.status(409).json({ duplicate: publicNeed(dup), error: 'A similar need is already open within 1 km.' });
    const photo = await savePhoto(req.file);
    const need = addNeed({ ...input, vulnerable: typeof input.vulnerable === 'string' ? input.vulnerable.split(',') : input.vulnerable }, input.source === 'sos' ? 'sos' : 'web');
    if (photo) need.photo = photo.url;
    if (dup) need.possibleDuplicate = dup.id;
    if (photo || dup) store.put('needs', need);
    changed(`New need reported: ${L.CATEGORIES[need.category].label}`);
    res.status(201).json({ code: need.code, id: need.id });
  });

  app.post('/api/needs/:id/confirm', limit('confirm', 10), (req, res) => {
    const n = store.get('needs', req.params.id) ?? fail(404, 'Need not found.');
    const who = sha256(req.ip + n.id).slice(0, 16);
    n.confirmedBy ??= [];
    if (!n.confirmedBy.includes(who)) { n.confirmedBy.push(who); n.confirmations += 1; store.put('needs', n); changed('A need was confirmed by another person'); }
    res.json({ confirmations: n.confirmations });
  });

  app.post('/api/needs/:id/verify', auth('ngo', 'admin'), (req, res) => {
    const n = store.get('needs', req.params.id) ?? fail(404, 'Need not found.');
    if (n.verified || n.rejected) fail(409, 'This need was already reviewed.');
    if (req.body.approve === false) n.rejected = true;
    else {
      n.verified = true;
      if (L.CATEGORIES[n.category].unitCost) n.unitCost = int(req.body.unitCost ?? n.unitCost, 1, 1_000_000, 'Unit cost');
    }
    store.put('needs', n);
    log(n.rejected ? 'NEED_REJECTED' : 'NEED_VERIFIED', { need: n.id, by: req.user.name });
    drainPool();
    changed(n.rejected ? 'A report was rejected' : 'A need was verified');
    res.json(publicNeed(n, true));
  });

  app.post('/api/sms', limit('sms', 60), (req, res) => {
    if (env.SMS_SECRET ? req.query.token !== env.SMS_SECRET : !demo) fail(403, 'SMS gateway is not enabled.');
    const parsed = L.parseSms(req.body.Body);
    let reply = 'Format: NEED WATER 200 40 26.14,91.73 note  OR  SOS 26.14,91.73 note';
    if (parsed) {
      const duplicate = parsed.category !== 'rescue' && L.findDuplicate(db.needs, parsed);
      const need = addNeed({ ...parsed, phone: req.body.From, place: 'Reported by SMS' }, 'sms');
      if (duplicate) {
        need.possibleDuplicate = duplicate.id;
        store.put('needs', need);
      }
      reply = `AegisRelief received it. Tracking code ${need.code}`;
      changed('New need received by SMS');
    }
    if (req.is('application/x-www-form-urlencoded'))
      return res.type('text/xml').send(`<?xml version="1.0"?><Response><Message>${reply.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</Message></Response>`);
    res.json({ ok: !!parsed, reply });
  });

  /* ---------- donations ---------- */
  const donationInput = (req) => {
    const u = userFrom(req);
    return {
      amount: int(req.body.amount, 10, 500_000, 'Amount (₹)'),
      name: req.body.anonymous ? 'Anonymous' : clean(req.body.name || u?.name, 60) || 'Anonymous',
      donorId: u?.id ?? null, needId: req.body.needId || null, campaignId: req.body.campaignId || null,
    };
  };
  const pending = new Map();

  app.post('/api/donations', limit('donate', 30), async (req, res) => {
    const input = donationInput(req);
    if (razorpay) {
      const r = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64') },
        body: JSON.stringify({ amount: input.amount * 100, currency: 'INR' }),
      });
      if (!r.ok) fail(502, 'The payment provider did not respond. You were not charged.');
      const order = await r.json();
      pending.set(order.id, input);
      return res.json({ razorpay: { key: env.RAZORPAY_KEY_ID, orderId: order.id, amount: order.amount } });
    }
    if (!demo) fail(503, 'Payments are not configured.');
    const d = donate({ ...input, mode: 'demo' });
    changed(`₹${d.amount.toLocaleString('en-IN')} donated (demo)`);
    res.status(201).json({ code: d.code });
  });

  app.post('/api/donations/verify', (req, res) => {
    const { razorpay_order_id: order, razorpay_payment_id: pay, razorpay_signature: sig } = req.body;
    const input = pending.get(order) ?? fail(404, 'Payment session not found.');
    const expected = createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${order}|${pay}`).digest('hex');
    if (String(sig).length !== expected.length || !timingSafeEqual(Buffer.from(String(sig)), Buffer.from(expected))) fail(400, 'Payment signature did not match.');
    pending.delete(order);
    const d = donate({ ...input, mode: 'razorpay', paymentRef: pay });
    changed('A donation was received');
    res.status(201).json({ code: d.code });
  });

  app.get('/api/my/donations', auth(), (req, res) => res.json(db.donations.filter((d) => d.donorId === req.user.id).reverse()));

  app.post('/api/pledges', limit('pledge', 20), (req, res) => {
    const u = userFrom(req);
    const n = store.get('needs', req.body.needId) ?? fail(404, 'Choose a need.');
    if (!n.verified || n.rejected || n.category === 'rescue') fail(409, 'This need is not accepting goods.');
    const open = L.openUnits(n);
    if (!open) fail(409, 'This need is already fully covered. Please pick another so nothing goes to waste.');
    const qty = int(req.body.qty, 1, open, 'Quantity');
    const contact = clean(req.body.contact, 100);
    if (!contact) fail(400, 'Add a phone number or email so the NGO can arrange pickup.');
    n.pledged += qty;
    store.put('needs', n);
    const p = store.put('pledges', { id: randomUUID(), needId: n.id, qty, contact, donorName: clean(req.body.name || u?.name, 60) || 'Anonymous', received: false, createdAt: Date.now() });
    log('GOODS_PLEDGED', { need: n.id, qty });
    changed('Goods were pledged');
    res.status(201).json({ ok: true });
  });

  app.get('/api/pledges', auth('ngo', 'admin'), (req, res) => res.json(db.pledges.filter((p) => !p.received).map((p) => ({ ...p, need: publicNeed(store.get('needs', p.needId), true) }))));

  /* ---------- shipments ---------- */
  const newShipment = (n, qty, extra) => {
    const s = store.put('shipments', {
      id: randomUUID(), code: code('SH'), needId: n.id, qty, qrToken: randomBytes(12).toString('hex'),
      otp: String(randomInt(1000, 10000)), volunteerId: null, proof: null, otpTries: 0, createdAt: Date.now(), ...extra,
    });
    log('SHIPMENT_CREATED', { shipment: s.code, need: n.id, qty, cost: s.cost });
    return s;
  };

  // Give every regional team one funded order, without resetting existing demos.
  if (demo) for (const region of db.regions) {
    const n = store.get('needs',region.camps[0].needId);
    const supplier = db.users.find(u=>u.demo && u.role === 'supplier' && u.region === region.id);
    if (!n?.sampleCamp || n.ordered || !supplier) continue;
    const qty = Math.floor(n.raised / n.unitCost);
    if (!qty) continue;
    n.ordered = qty;
    n.spent = qty*n.unitCost;
    store.put('needs',n);
    const index = db.regions.indexOf(region);
    const ready = index % 2 === 0;
    const shipment = newShipment(n,qty,{cost:n.spent,supplierId:supplier.id,status:ready?'dispatched':'ordered'});
    if (ready) log('DISPATCHED',{shipment:shipment.code, by:supplier.name});
    if (ready && index >= 6) {
      const volunteer = db.users.find(u=>u.demo && u.region===region.id && u.role==='volunteer');
      const flagged = index % 4 === 2;
      const problems = flagged ? ['Volunteer and camp counts differ', 'No photo'] : [];
      const counts = {driver:qty, camp:flagged?qty-2:qty};
      Object.assign(shipment,{ status:flagged?'flagged':'verified', round:1, volunteerId:volunteer.id,
        counts, proof:{ problems, distance:35, at:Date.now(), simulated:true }, sample:true });
      const hold=index===8;
      if(hold){
        shipment.status='audit_pending';
        shipment.audit={units:qty,reasons:['Sample spot check for training']};
        log('AUDIT_HELD',{shipment:shipment.code,round:1,units:qty,sample:true});
      } else if (!flagged) {
        shipment.confirmed=qty;
        shipment.deliveredAt=Date.now();
        n.delivered=qty;
        store.put('needs',n);
      }
      store.put('shipments',shipment);
      log('PICKED_UP',{shipment:shipment.code,by:volunteer.name});
      log(flagged?'DELIVERY_FLAGGED':hold?'DELIVERY_PENDING':'DELIVERY_VERIFIED',{shipment:shipment.code,need:n.id,problems,distance:35,counts,sample:true});
    }
  }

  app.post('/api/pledges/:id/receive', auth('ngo', 'admin'), (req, res) => {
    const p = store.get('pledges', req.params.id) ?? fail(404, 'Pledge not found.');
    if (p.received) fail(409, 'Already received.');
    const n = store.get('needs', p.needId);
    p.received = true;
    n.pledgeShipped += p.qty;
    store.put('pledges', p);
    store.put('needs', n);
    newShipment(n, p.qty, { cost: 0, supplierId: null, status: 'dispatched', fromPledge: true });
    changed('Pledged goods received');
    res.json({ ok: true });
  });

  app.get('/api/suppliers', auth('ngo', 'admin'), (req, res) => res.json(db.users.filter((u) => u.role === 'supplier' && u.approved).map((u) => ({ id: u.id, name: u.name, region:u.region }))));

  app.post('/api/shipments', auth('ngo', 'admin'), (req, res) => {
    const n = store.get('needs', req.body.needId) ?? fail(404, 'Need not found.');
    if (!n.verified || n.rejected) fail(409, 'Verify this need first.');
    const supplier = n.unitCost ? store.get('users', req.body.supplierId) : null; // rescue goes straight to volunteers
    if (n.unitCost && (supplier?.role !== 'supplier' || !supplier.approved)) fail(400, 'Choose an approved supplier.');
    const funded = n.unitCost ? Math.floor((n.raised - n.spent) / n.unitCost) : n.quantity;
    const max = Math.min(funded, n.quantity - n.pledged - n.ordered);
    if (max < 1) fail(409, 'No funded units are waiting to be ordered.');
    const qty = int(req.body.qty, 1, max, 'Quantity');
    n.ordered += qty;
    n.spent += qty * n.unitCost;
    store.put('needs', n);
    const s = newShipment(n, qty, { cost: qty * n.unitCost, supplierId: supplier?.id ?? null, status: supplier ? 'ordered' : 'dispatched' });
    changed('A supply order was placed');
    res.status(201).json(shipmentView(s, req.user));
  });

  app.get('/api/shipments', auth('ngo', 'admin', 'supplier', 'volunteer'), (req, res) => {
    const u = req.user;
    const list = db.shipments.filter((s) =>
      u.role === 'supplier' ? s.supplierId === u.id :
      u.role === 'volunteer' ? s.volunteerId === u.id || (s.status === 'dispatched' && !s.volunteerId) : true);
    res.json(list.map((s) => shipmentView(s, u)).reverse());
  });

  // Assign a token once to handovers started before two-sided counts were added.
  for (const s of db.shipments) {
    if (s.status === 'in_transit' && !s.round) {
      s.round = 1;
      if (store.get('needs', s.needId).category !== 'rescue') s.campKey = randomUUID();
      store.put('shipments', s);
    }
  }

  const getShipment = (id) => store.get('shipments', id) ?? fail(404, 'Shipment not found.');

  app.get('/api/shipments/:id/qr', auth('ngo', 'admin', 'supplier'), async (req, res) => {
    const s = getShipment(req.params.id);
    if (req.user.role === 'supplier' && s.supplierId !== req.user.id) fail(403, 'Not your order.');
    const text = `RC:${s.code}:${s.qrToken}`;
    res.json({ text, image: await QRCode.toDataURL(text, { width: 320, margin: 2 }), code: s.code });
  });

  app.post('/api/shipments/:id/dispatch', auth('supplier'), (req, res) => {
    const s = getShipment(req.params.id);
    if (s.supplierId !== req.user.id || s.status !== 'ordered') fail(409, 'This order cannot be dispatched.');
    s.status = 'dispatched';
    store.put('shipments', s);
    log('DISPATCHED', { shipment: s.code, by: req.user.name });
    changed('A shipment is ready for volunteers');
    res.json(shipmentView(s, req.user));
  });

  app.post('/api/shipments/:id/claim', auth('volunteer'), (req, res) => {
    const s = getShipment(req.params.id);
    if (s.status !== 'dispatched' || s.volunteerId) fail(409, 'Another volunteer has this delivery.');
    s.volunteerId = req.user.id;
    s.status = 'in_transit';
    s.round ??= 1;
    s.campKey = store.get('needs', s.needId).category === 'rescue' ? null : randomUUID();
    store.put('shipments', s);
    log('PICKED_UP', { shipment: s.code, by: req.user.name });
    changed('A volunteer picked up a delivery');
    res.json(shipmentView(s, req.user));
  });

  // Keep the camp token valid for a late or offline response. Escalation never credits stock.
  app.post('/api/shipments/:id/escalate', auth('volunteer'), (req,res) => {
    const s = getShipment(req.params.id);
    if (s.volunteerId !== req.user.id) fail(403, 'Only the assigned volunteer can escalate.');
    if (s.status !== 'in_transit' || req.body.round !== s.round || !s.campKey ||
        s.counts?.driver == null || s.counts?.camp != null || s.campAlert)
      fail(409, 'Refresh the handover. Escalation requires a saved volunteer count and a missing camp count.');
    s.campAlert = Date.now();
    store.put('shipments',s);
    log('CAMP_RESPONSE_REQUESTED',{shipment:s.code,round:s.round});
    changed('A camp response needs NGO follow-up');
    res.json({ok:true});
  });

  // The private tracking view grants a one-attempt camp token. Neither party
  // sees the other's count before submission. Replays cannot change the first vote.
  app.post('/api/shipments/:id/count', limit('handover', 240), (req, res) => {
    const s = getShipment(req.params.id);
    const { side, units, round, token } = req.body;
    if (side === 'camp') {
      if (!s.campKey || token !== s.campKey) fail(403, 'Reopen the private report to record a count.');
    } else if (side === 'driver') {
      const user = userFrom(req);
      if (!user?.approved || user.role !== 'volunteer' || user.id !== s.volunteerId)
        fail(403, 'Only the assigned volunteer can record this count.');
    } else fail(400, 'Unknown handover role.');
    if (round !== s.round || s.status !== 'in_transit' || !s.campKey)
      fail(409, 'This attempt has ended. Refresh the shipment.');
    if (!Number.isSafeInteger(units) || units < 0 || units > remaining(s)) fail(400, 'Count outside shipment.');
    s.counts ??= {};
    if (s.counts[side] != null) {
      if (s.counts[side] !== units) fail(409, 'Count already recorded. Ask the NGO to restart this attempt.');
      return res.json({ saved: true });
    }
    if (side === 'camp' && s.campAlert) {
      s.campAlert = null;
      log('CAMP_RESPONDED',{shipment:s.code,round});
    }
    s.counts[side] = units;
    store.put('shipments', s);
    log('COUNT_SAVED', { shipment: s.code, round, side });
    changed('A handover count was saved');
    res.json({ saved: true });
  });

  const resetAttempt = (s, status) => {
    Object.assign(s, { status, audit:null, campAlert: null, volunteerId: null, proof: null, counts: null,
      round: (s.round ?? 1) + 1, campKey: null, otp: String(randomInt(1000, 10000)), otpTries: 0 });
  };

  // Keep the original order and spend intact. Only newly accepted units get credit.
  const complete = (s, units) => {
    const n = store.get('needs', s.needId);
    if (units > remaining(s) || n.delivered + units > n.quantity) fail(409, 'Too many units.');
    s.confirmed = (s.confirmed ?? 0) + units;
    n.delivered += units;
    if (s.confirmed === s.qty) {
      s.status = 'verified';
      s.deliveredAt = Date.now();
      s.campKey = null;
    } else resetAttempt(s, 'awaiting_stock');
    store.put('needs', n);
  };

  function creditOrHold(s,units) {
    if (s.audit?.reasons.length) {
      s.status='audit_pending';
      s.audit.units=units;
      log('AUDIT_HELD',{shipment:s.code,round:s.round,units});
    } else complete(s,units);
  }

  // A camp token permits one structured concern, without a name or free text.
  app.post('/api/shipments/:id/concern',limit('concern',30),(req,res)=>{
    const s=getShipment(req.params.id);
    if(!s.campKey || req.body.token!==s.campKey) fail(403,'Open the private camp report.');
    if(s.status!=='in_transit'||req.body.round!==s.round||s.concern) fail(409,'No open reporting slot.');
    s.concern=true;
    store.put('shipments',s);
    log('INDEPENDENT_CHECK_REQUESTED',{shipment:s.code,round:s.round});
    changed('An independent check was requested');
    res.json({ok:true});
  });

  app.get('/api/audits',auth('auditor'),(_req,res)=>{
    res.json(db.shipments.filter(s=>s.status==='audit_pending').map(s=>({
      id:s.id,code:s.code,round:s.round,place:store.get('needs',s.needId).place,
      reasons:s.audit.reasons,units:s.audit.units,counts:s.counts,distance:s.proof.distance
    })));
  });
  app.post('/api/audits/:id',auth('auditor'),(req,res)=>{
    const s=getShipment(req.params.id);
    const {round,accept,checked}=req.body;
    if(s.status!=='audit_pending'||round!==s.round)fail(409,'This review is no longer open.');
    if([s.volunteerId,s.supplierId,s.audit.reviewer].includes(req.user.id))fail(403,'Independent auditor required.');
    if(typeof accept!=='boolean'||(accept&&checked!==s.audit.units))fail(400,'Confirm the proposed quantity independently or return the case.');
    const units=s.audit.units;
    if(accept){s.concern=false;complete(s,units);}
    else {s.concern=true;resetAttempt(s,'awaiting_stock');}
    store.put('shipments',s);
    log(accept?'AUDIT_ACCEPTED':'AUDIT_RETURNED',{shipment:s.code,round,accepted:accept?units:0,by:req.user.id});
    changed('Independent check completed');
    res.json({status:s.status});
  });

  // Stateless exercise uses the same approval policy as the actual review route.
  if(demo)app.post('/api/judge',limit('judge',240),(req,res)=>{
    const counts=L.reconcile(10,8,7);
    if(!decision(req.body.units,counts,['Volunteer and camp counts differ']))
      fail(400,'Blocked. Both parties accounted for only 7 kits.');
    res.json({accepted:req.body.units,remaining:10-req.body.units,spent:5000});
  });

  app.post('/api/shipments/:id/restart', auth('ngo', 'admin'), (req, res) => {
    const s = getShipment(req.params.id);
    if(req.user.region && req.user.region!==store.get('needs',s.needId).campaignId)fail(403,'Use your own regional desk.');
    if (!['in_transit', 'awaiting_stock'].includes(s.status) || req.body.round !== (s.round ?? 1))
      fail(409, 'Refresh this shipment before releasing it.');
    const restocked = s.status === 'awaiting_stock';
    resetAttempt(s, 'dispatched');
    store.put('shipments', s);
    log(restocked ? 'STOCK_READY' : 'HANDOVER_RESET', { shipment: s.code, remaining: remaining(s), by: req.user.name });
    changed('Shipment ready for pickup');
    res.json({ ok: true });
  });

  app.post('/api/shipments/:id/deliver', auth('volunteer'), upload.single('photo'), async (req, res) => {
    const s = getShipment(req.params.id);
    if (s.volunteerId !== req.user.id || s.status !== 'in_transit') fail(409, 'This delivery is not assigned to you.');
    if (String(req.body.qr ?? '').trim() !== `RC:${s.code}:${s.qrToken}`) fail(400, 'That QR code does not belong to this shipment.');
    const n = store.get('needs', s.needId);
    const round = s.round;
    const counts = balance(s);
    if (n.category !== 'rescue' && (!counts || Number(req.body.round) !== round))
      fail(409, 'Save both counts for this attempt before submitting proof.');
    const here = coord(req.body.lat, req.body.lng);
    const distance = Math.round(L.distanceMetres(here, n));
    const photo = await savePhoto(req.file);
    if (s.round !== round || s.status !== 'in_transit') fail(409, 'This delivery was already submitted.');
    const history=db.shipments.flatMap(x=>x.auditHistory??[]);
    const reused=photo && (history.some(h=>h.photo===photo.hash) ||
      db.ledger.some(e=>e.type.startsWith('DELIVERY_') && e.data.photoHash===photo.hash && e.data.shipment!==s.code));
    const at=Date.now(),site=sha256([(n.place??'').trim().toLowerCase(),n.lat.toFixed(2),n.lng.toFixed(2)].join('|'));
    const reasons=n.category==='rescue'?[]:screen(history,s.volunteerId,site,at,randomInt(100)<auditPercent,s.concern);
    s.audit={reasons};
    (s.auditHistory??=[]).push({at,site,volunteer:s.volunteerId,photo:photo?.hash});
    const otpOk = s.otpTries < 5 && req.body.otp === s.otp;
    s.otpTries += 1;
    const problems = [
      counts?.disputed && 'Volunteer and camp counts differ',
      counts?.due && 'Partial delivery',
      distance > L.GEOFENCE_METRES && `GPS is ${distance} m from the drop point`,
      !otpOk && 'Recipient code did not match',
      !photo && 'No photo',
      reused && 'Photo was already used for another delivery',
    ].filter(Boolean);
    s.proof = { ...here, distance, photo: photo?.url ?? null, photoHash: photo?.hash ?? null, at: Date.now(), problems };
    if (problems.length) s.status = 'flagged'; else creditOrHold(s, remaining(s));
    store.put('shipments', s);
    log(problems.length ? 'DELIVERY_FLAGGED' : s.status==='audit_pending'?'DELIVERY_PENDING':'DELIVERY_VERIFIED', { shipment: s.code, need: s.needId, round, counts, confirmed: s.confirmed ?? 0, distance, photoHash: s.proof.photoHash, problems });
    changed(s.status==='verified'?'Delivery verified':'A delivery needs review');
    res.json({ status: s.status, problems });
  });

  app.post('/api/shipments/:id/review', auth('ngo', 'admin'), (req, res) => {
    const s = getShipment(req.params.id);
    if (s.status !== 'flagged') fail(409, 'Nothing to review.');
    const note = clean(req.body.note, 200);
    if (!note) fail(400, 'Write a short reason. It goes on the public ledger.');
    const { approve, units, round } = req.body;
    if (typeof approve !== 'boolean' || round !== (s.round ?? 1)) fail(409, 'Refresh this review.');
    const counts = balance(s);
    const need=store.get('needs',s.needId);
    if(req.user.region && req.user.region!==need.campaignId) fail(403,'Use your own regional desk.');
    if (approve && (!s.proof?.problems?.length || s.proof.problems.some(p =>
        !['Volunteer and camp counts differ','Partial delivery'].includes(p))))
      fail(409,'Evidence checks failed. Return the shipment for a new handover.');
    if (approve && !decision(units,counts,s.proof.problems))
      fail(400, 'Confirm only units accounted for in this handover.');
    if (approve) {
      if(s.audit)s.audit.reviewer=req.user.id;
      creditOrHold(s,units);
    }
    else resetAttempt(s, 'dispatched');
    store.put('shipments', s);
    log(s.status==='audit_pending'?'REVIEW_PENDING':approve?'REVIEW_APPROVED':'REVIEW_REJECTED', { shipment: s.code, round, accepted: approve && s.status!=='audit_pending' ? units : 0,
      remaining: remaining(s), by: req.user.name, note });
    changed('A flagged delivery was reviewed');
    res.json({ ok: true });
  });

  /* ---------- tracking ---------- */
  app.get('/api/track/:code', limit('track', 300), (req, res) => {
    const c = req.params.code.trim().toUpperCase();
    const d = db.donations.find((x) => x.code === c);
    if (d) {
      const ids = [...new Set(d.allocations.map((a) => a.needId))];
      return res.json({
        type: 'donation', code: d.code, amount: d.amount, donor: d.donorName, pooled: d.pooled, createdAt: d.createdAt, mode: d.mode,
        items: ids.map((id) => ({
          amount: d.allocations.filter((a) => a.needId === id).reduce((t, a) => t + a.amount, 0),
          need: publicNeed(store.get('needs', id)),
          shipments: db.shipments.filter((s) => s.needId === id).map((s) => ({ code: s.code, status: s.status, qty: s.qty, remaining: remaining(s), deliveredAt: s.deliveredAt, distance: s.proof?.distance })),
        })),
      });
    }
    const n = db.needs.find((x) => x.code === c) ?? fail(404, 'No record with that code. Check it and try again.');
    res.json({
      type: 'need', code: n.code, need: publicNeed(n),
      shipments: db.shipments.filter((s) => s.needId === n.id).map((s) => ({
        code: s.code, status: s.status, qty: s.qty,
        remaining: remaining(s),
        ...(s.status === 'in_transit' ? { otp: n.category === 'rescue' || s.counts?.camp != null ? s.otp : null, id: s.id, round: s.round,
          token: s.campKey, requested:!!s.concern, myCount: s.counts?.camp } : {}),
      })),
    });
  });

  /* ---------- admin ---------- */
  app.get('/api/admin/pending', auth('admin'), (req, res) => res.json(db.users.filter((u) => !u.approved).map(({ passHash, ...u }) => u)));
  app.post('/api/admin/users/:id/approve', auth('admin'), (req, res) => {
    const u = store.get('users', req.params.id) ?? fail(404, 'User not found.');
    u.approved = true;
    store.put('users', u);
    log('ACCOUNT_APPROVED', { name: u.name, role: u.role, by: req.user.name });
    changed('An account was approved');
    res.json({ ok: true });
  });

  // Demo only: secretly edit a past entry so you can show the ledger catching it, then restore it.
  let tampered = null;
  app.post('/api/admin/tamper', auth('admin'), (req, res) => {
    if (!demo) fail(403, 'Only available in demo mode.');
    if (tampered) {
      store.put('ledger', tampered);
      tampered = null;
    } else {
      const entry = db.ledger.find((e) => e.type === 'DONATION') ?? fail(409, 'No donation to tamper with yet.');
      tampered = structuredClone(entry);
      store.put('ledger', { ...entry, data: { ...entry.data, amount: entry.data.amount * 10 } });
    }
    changed(tampered ? 'Demo: a ledger entry was altered' : 'Demo: ledger restored');
    res.json({ tampered: !!tampered, check: verifyChain(db.ledger, db.donations) });
  });

  app.post('/api/admin/anchor', auth('admin'), async (req, res) => {
    if (!anchorEnabled(env)) fail(503, 'Set CHAIN_RPC_URL, CHAIN_PRIVATE_KEY and ANCHOR_ADDRESS first.');
    const check = verifyChain(db.ledger, db.donations);
    if (!check.ok) fail(409, check.reason);
    const receipt = await anchorHead(env, check.head, check.length);
    log('ANCHORED', { head: check.head, entries: check.length, tx: receipt.hash });
    changed('Ledger anchored on-chain');
    res.json({ tx: receipt.hash });
  });

  /* ---------- static + errors ---------- */
  app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown API route.' }));
  const dist = path.join(ROOT, 'dist');
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.use((req, res, next) => (req.method === 'GET' ? res.sendFile(path.join(dist, 'index.html')) : next()));
  }
  app.use((err, req, res, next) => {
    const status = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 413 : 500);
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Something went wrong on the server.' : status === 413 ? 'That upload is too large (4 MB max).' : err.message });
  });

  return { app, server, io, store };
}
