import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';

export const session = {
  get: () => { try { return JSON.parse(localStorage.getItem('rc-session')); } catch { return null; } },
  set: (s) => { s ? localStorage.setItem('rc-session', JSON.stringify(s)) : localStorage.removeItem('rc-session'); window.dispatchEvent(new Event('rc-session')); },
};

export async function api(path, { method, body, form } = {}) {
  const s = session.get();
  const headers = s ? { Authorization: `Bearer ${s.token}` } : {};
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch('/api' + path, { method: method ?? (body || form ? 'POST' : 'GET'), headers, body: form ?? (body && JSON.stringify(body)) });
  } catch {
    throw Object.assign(new Error('No connection to the server. Check your network and try again.'), { offline: true });
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && s) session.set(null);
  if (!res.ok) throw Object.assign(new Error(data.error || 'The request failed.'), { status: res.status, data });
  return data;
}

export const socket = io({ autoConnect: true });

/** Fetch data and refetch whenever anyone changes something. */
export function useLive(path) {
  const [state, setState] = useState({ data: null, error: null });
  const load = useCallback(() => {
    if (!path) return;
    api(path).then((data) => setState({ data, error: null })).catch((e) => setState((s) => ({ data: s.data, error: e.message })));
  }, [path]);
  useEffect(() => {
    load();
    socket.on('change', load);
    socket.on('connect', load);
    window.addEventListener('rc-session', load);
    return () => { socket.off('change', load); socket.off('connect', load); window.removeEventListener('rc-session', load); };
  }, [load]);
  return { ...state, reload: load };
}

/* Offline queue: reports typed without a network are sent when it returns. */
const KEY = 'rc-queue';
export const queued = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
export const enqueue = (report) => localStorage.setItem(KEY, JSON.stringify([...queued(), report]));
let flushing = false;
export async function flushQueue(notify) {
  if (flushing || !navigator.onLine) return;
  flushing = true;
  try {
    for (const item of queued()) {
      try {
        const r = await api('/needs', { body: { ...item, force: true } });
        notify(`Saved report sent. Tracking code ${r.code}`);
        const codes = JSON.parse(localStorage.getItem('rc-codes') || '[]');
        localStorage.setItem('rc-codes', JSON.stringify([r.code, ...codes].slice(0, 10)));
      } catch (e) {
        if (e.offline || e.status === 429 || e.status >= 500) break;
        notify(`A saved report was rejected: ${e.message}`);
      }
      localStorage.setItem(KEY, JSON.stringify(queued().slice(1)));
    }
  } finally { flushing = false; }
}
