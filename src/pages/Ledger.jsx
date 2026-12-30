import {signals} from '../twin.js';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, useLive } from '../api.js';
import Chain from '../components/Chain.jsx';
import { Loading, Page, Problem, rupees, useApp } from '../components/ui.jsx';
import { useT } from '../i18n.js';

const axis = { tick: { fill: 'var(--muted)', fontSize: 12 }, stroke: 'var(--line)' };
const tip = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, color: 'var(--ink)' }, itemStyle: { color: 'var(--ink)' }, cursor: { fill: 'var(--tint)' } };

export default function Ledger() {
  const t = useT();
  const { user, notify, config } = useApp();
  const { data, error } = useLive('/ledger');
  const stats = useLive('/stats').data;
  if (!data) return error ? <Page title={t('Transparency')}><Problem error={error} /></Page> : <Loading />;
  const { check, entries } = data;
  const alerts = signals(entries);
  const act = (path) => api(path, { method: 'POST' }).then((r) => r.tx && notify(`Anchored: ${r.tx}`)).catch((e) => notify(e.message));
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify([...entries].reverse(), null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'aegis-relief-ledger.json' }).click();
    URL.revokeObjectURL(url);
  };
  return (
    <Page title={t('Transparency')} intro={t('Every step is written to a hash chain: each entry contains the fingerprint of the one before it, so a quiet edit is detectable.')}>
      {entries.some(e => e.redacted) && <p className="mb-3">Older entries hide private details in this export. The server checks the original records.</p>}
      <div role="status" className={`card mb-5 !border-2 ${check.ok ? '!border-low' : '!border-critical'}`}>
        <h2 className={check.ok ? 'text-low' : 'text-critical'}>{check.ok ? `Record intact: ${check.length} entries checked` : t('Tampering detected')}</h2>
        <p className="mt-1 break-all text-sm text-muted">{check.ok ? `Latest fingerprint: ${check.head}` : check.reason}</p>
        {user?.role === 'admin' && (
          <div className="mt-3 flex flex-wrap gap-2">
            {config?.demo && <button className="btn btn-quiet" onClick={() => act('/admin/tamper')}>{check.ok ? t('Demo: secretly edit a donation') : t('Demo: restore the record')}</button>}
            {config?.anchor && <button className="btn btn-primary" disabled={!check.ok} onClick={() => act('/admin/anchor')}>{t('Anchor on-chain')}</button>}
          </div>
        )}
      </div>
      <details className="card mb-5">
        <summary className="font-bold cursor-pointer">Review alerts · {alerts.length} signals across {entries.length} recent entries</summary>
        <p className="my-2 text-muted">Checks for repeated donation references, identical orders, reused photos and flagged deliveries. Historical alerts may already be resolved. Inspect the entries before drawing conclusions about fraud.</p>
        <ul className="max-h-64 overflow-auto">{alerts.map((a,i)=><li key={i}>Entry #{a.index} · {a.reason}</li>)}</ul>
      </details>
      {stats && (
        <div className="mb-6 grid gap-4 lg:grid-cols-2">
          <figure className="card">
            <figcaption className="mb-3"><h3>{t('Money by category')}</h3><p className="text-sm text-muted">{t('Raised against what is still short, in rupees.')}</p></figcaption>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={stats.byCategory} layout="vertical" margin={{ left: 8, right: 8 }}>
                <CartesianGrid horizontal={false} stroke="var(--line)" />
                <XAxis type="number" {...axis} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
                <YAxis type="category" dataKey="name" width={110} {...axis} />
                <Tooltip {...tip} formatter={rupees} />
                <Legend formatter={(v) => <span style={{ color: 'var(--ink)' }}>{v}</span>} />
                <Bar dataKey="raised" name="Raised" stackId="a" fill="var(--brand)" stroke="var(--surface)" strokeWidth={2} />
                <Bar dataKey="gap" name="Still short" stackId="a" fill="var(--gap)" stroke="var(--surface)" strokeWidth={2} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </figure>
          <figure className="card">
            <figcaption className="mb-3"><h3>{t('Reports by stage')}</h3><p className="text-sm text-muted">{stats.medianHours == null ? t('No verified deliveries yet.') : `Median time from report to delivery: ${stats.medianHours} hours.`}</p></figcaption>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={stats.byStatus} margin={{ left: -20 }}>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="name" {...axis} interval={0} />
                <YAxis allowDecimals={false} {...axis} />
                <Tooltip {...tip} />
                <Bar dataKey="count" name="Reports" fill="var(--brand)" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </figure>
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2>{t('Ledger')}</h2>
        <button className="btn btn-quiet no-print" onClick={download}>Download latest {entries.length} entries</button>
      </div>
      <Chain entries={entries.slice(0, 50)} brokenAt={check.brokenAt} />
    </Page>
  );
}
