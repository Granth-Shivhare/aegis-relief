import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, useLive } from '../api.js';
import MapView from '../components/MapView.jsx';
import { ago, Empty, Loading, Meter, Page, Problem, rupees, Status, Urgency, useApp } from '../components/ui.jsx';
import { useT } from '../i18n.js';

export default function Needs() {
  const t = useT();
  const { config, notify } = useApp();
  const { data, error } = useLive('/needs');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('open');
  const [params,setParams] = useSearchParams();
  const region = params.get('region') || '';
  const campaigns = useLive('/campaigns').data || [];
  const [q, setQ] = useState('');
  if (!data) return error ? <Page title={t('Needs map')}><Problem error={error} /></Page> : <Loading />;
  const list = data.filter((n) =>
    (!region || region === n.campaignId) &&
    (!category || n.category === category) &&
    (status === 'all' || (status === 'open' ? n.status !== 'delivered' : n.status === status)) &&
    `${n.place} ${n.description} ${t(n.label)}`.toLowerCase().includes(q.toLowerCase()));
  const confirm = (n) => api(`/needs/${n.id}/confirm`, { method: 'POST' }).then(() => notify(t('Thanks. Your confirmation was added.'))).catch((e) => notify(e.message));

  return (
    <Page title={t('Needs map')} intro={t('Sorted by priority score. Public locations are rounded to about 1 km to protect households.')} actions={<Link className="btn btn-primary" to="/report">{t('Report a need')}</Link>}>
      <Problem error={error} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select className="input" aria-label="Campaign" value={region} onChange={e=>setParams(e.target.value ? {region:e.target.value} : {})}>
          <option value="">All campaigns</option>
          {campaigns.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}
        </select>
        <input className="input" placeholder={t('Search place or detail')} aria-label={t('Search place or detail')} value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">{t('All categories')}</option>
          {Object.entries(config?.categories ?? {}).map(([k, c]) => <option key={k} value={k}>{t(c.label)}</option>)}
        </select>
        <select className="input" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="open">{t('Not yet delivered')}</option><option value="reported">{t('Awaiting verification')}</option><option value="verified">{t('Needs funding')}</option>
          <option value="funded">{t('Funded')}</option><option value="in_transit">{t('On the way')}</option><option value="delivered">{t('Delivered')}</option><option value="all">{t('Everything')}</option>
        </select>
      </div>
      <p className="mb-3 font-bold">{list.length} matching requests {config?.demo && '· Demo data'}</p>
      <MapView points={list} popup={(n) => <><strong>{t(n.label)}</strong><br />{n.place}<br />{n.quantity} {n.unit}</>} />
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {list.map((n) => (
          <article key={n.id} className="card flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><h3>{t(n.label)}: {n.quantity.toLocaleString('en-IN')} {n.unit}</h3><p className="text-sm text-muted">{n.place || 'Location on map'}, {ago(n.createdAt)}</p></div>
              <Urgency need={n} />
            </div>
            {n.description && <p className="break-words">{n.description}</p>}
            <div className="flex flex-wrap gap-2">
              <Status value={n.status} />
              <span className="chip">{n.people} people</span>
              {n.vulnerable.map((v) => <span key={v} className="chip">{t(v)}</span>)}
              {n.confirmations > 0 && <span className="chip">{n.confirmations} also confirm</span>}
              {n.source !== 'web' && <span className="chip uppercase">{n.source}</span>}
            </div>
            {n.target > 0 && n.status !== 'reported' && <div><Meter value={n.raised} max={n.target} label="Funding" /><p className="mt-1 text-sm">{rupees(n.raised)} of {rupees(n.target)}{n.pledged ? `, plus ${n.pledged} ${n.unit} pledged as goods` : ''}</p></div>}
            <details className="text-sm text-muted">
              <summary className="cursor-pointer">{t('Why this score?')}</summary>
              Severity {n.parts.severity}/40, people {n.parts.people}/25, vulnerable {n.parts.vulnerable}/15, waiting {n.parts.waiting}/10, unmet {n.parts.unmet}/10.
            </details>
            <div className="mt-auto flex flex-wrap gap-2">
              {n.openUnits > 0 && n.target > 0 && n.status === 'verified' && <Link className="btn btn-primary" to={`/donate?need=${n.id}`}>{t('Help with this')}</Link>}
              {n.status !== 'delivered' && <button className="btn btn-quiet" onClick={() => confirm(n)}>{t('I see this too')}</button>}
            </div>
          </article>
        ))}
      </div>
      {!list.length && <Empty>{t('Nothing matches these filters.')}</Empty>}
    </Page>
  );
}
