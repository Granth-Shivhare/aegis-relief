import { useEffect, useState } from 'react';
import { countKey, recordCount, syncCounts } from '../handover.js';
import { useApp, Problem } from './ui.jsx';
import { useT } from '../i18n.js';

export function CountForm({ s, side }) {
  const { notify } = useApp();
  const t = useT();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const key = countKey(s, side);
  const [pending, setPending] = useState(() => !!localStorage.getItem(key));
  useEffect(() => {
    const refresh = () => setPending(!!localStorage.getItem(key));
    window.addEventListener('rc-count', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('rc-count', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [key]);
  if (s.myCount != null) return <p className="font-bold text-brand">{t('Your count')} {s.myCount} / {s.remaining}</p>;
  if (pending) return <p role="status">{t('Count saved on this device. Waiting to sync.')} <button className="btn btn-quiet" onClick={() => syncCounts(notify)}>{t('Retry')}</button></p>;
  return <form className="space-y-2 py-2" onSubmit={async e => {
    e.preventDefault();
    setBusy(true);
    try { await recordCount(s, side, Number(value)); setError(''); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }}>
    <label className="field">{t(side === 'camp' ? 'Units you received' : 'Units you handed over')} (0–{s.remaining})
      <input required className="input" type="number" min="0" max={s.remaining} step="1" value={value} onChange={e => setValue(e.target.value)} />
    </label>
    <p className="text-sm">{t('Count independently. Only the NGO can restart a saved count.')}</p>
    <Problem error={error} />
    <button className="btn btn-primary" disabled={busy}>{t('Save count')}</button>
  </form>;
}

export function Balance({ value }) {
  const t = useT();
  return <dl className="grid grid-cols-3 gap-2 rounded-xl bg-tint p-3 text-center">
    {[[t('Agreed'), value.agreed], [t('Disputed'), value.disputed], [t('Still due'), value.due]].map(([label, n]) =>
      <div key={label}><dt className="text-sm">{label}</dt><dd className="font-display text-3xl font-bold">{n}</dd></div>)}
  </dl>;
}
