import { api, session } from './api.js';

// One key per side and attempt. Never queue photos, tracking codes, GPS or OTPs.
const prefix = 'rc-count:';
export const countKey = (s, side) => prefix + [s.id, s.round, side].join(':');
const owner = () => session.get()?.user?.id;
const updated = () => window.dispatchEvent(new Event('rc-count'));
const send = (item) => api('/shipments/' + item.id + '/count', { body: item.body });
const temporary = (e) => e.offline || e.status === 429 || e.status >= 500;

export async function recordCount(s, side, units) {
  const key = countKey(s, side);
  const item = { id: s.id, code: s.code, owner: side === 'driver' ? owner() : null,
    body: { round: s.round, units, side, token: side === 'camp' ? s.token : undefined } };
  if (localStorage.getItem(key)) throw new Error('A count is waiting to sync.');
  if (navigator.onLine) {
    try { await send(item); return; } catch (e) { if (!temporary(e)) throw e; }
  }
  localStorage.setItem(key, JSON.stringify(item));
  updated();
}

let syncing = false;
export async function syncCounts(notify) {
  if (syncing || !navigator.onLine) return;
  syncing = true;
  try {
    for (const key of Object.keys(localStorage).filter(k => k.startsWith(prefix))) {
      try {
        const item = JSON.parse(localStorage.getItem(key));
        if (!item || (item.owner && item.owner !== owner())) continue;
        await send(item);
        notify(item.code + ' count synced.');
      } catch (e) {
        if (temporary(e) || e.status === 401) continue;
        notify('Count not accepted. ' + e.message);
      }
      localStorage.removeItem(key);
      updated();
    }
  } finally { syncing = false; }
}
