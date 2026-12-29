import { CountForm } from '../components/Handover.jsx';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, useLive } from '../api.js';
import { ago, Meter, Page, Problem, rupees, Status, useApp } from '../components/ui.jsx';
import { useT } from '../i18n.js';

const STAGES = ['reported', 'verified', 'funded', 'in_transit', 'delivered'];
function Journey({ status }) {
  const t = useT();
  const at = STAGES.indexOf(status);
  return (
    <ol className="grid grid-cols-5 gap-1 text-center text-xs sm:text-sm" aria-label={`Current stage: ${status.replace('_', ' ')}`}>
      {STAGES.map((s, i) => <li key={s} className={i <= at ? 'font-bold text-brand' : 'text-muted'}><div className={`mb-1 h-2 rounded-full ${i <= at ? 'bg-brand' : 'bg-tint'}`} /><span className="capitalize">{t(s === 'in_transit' ? 'on the way' : s)}</span></li>)}
    </ol>
  );
}

export default function Track() {
  const t = useT();
  const { code } = useParams();
  const go = useNavigate();
  const { config,notify } = useApp();
  const [input, setInput] = useState(code || '');
  const { data, error } = useLive(code ? `/track/${encodeURIComponent(code)}` : null);
  const fresh = data?.code === code?.toUpperCase() ? data : null;
  const recent = JSON.parse(localStorage.getItem('rc-codes') || '[]');
  return (
    <Page title={t('Track')} intro={t('Enter a donation code (DN-) or a report code (ND-).')}>
      <form onSubmit={(e) => { e.preventDefault(); if (input.trim()) go(`/track/${input.trim().toUpperCase()}`); }} className="flex max-w-xl gap-2">
        <input className="input" aria-label="Tracking code" placeholder="DN-1A2B3C4D5E" value={input} onChange={(e) => setInput(e.target.value)} />
        <button className="btn btn-primary">{t('Track')}</button>
      </form>
      {!code && recent.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2 text-sm"><span className="text-muted">{t('Reported from this device:')}</span>{recent.map((c) => <button key={c} className="chip cursor-pointer" onClick={() => go(`/track/${c}`)}>{c}</button>)}</div>}
      <div className="mt-6 max-w-3xl space-y-4">
        <Problem error={code && !fresh ? error : null} />
        {fresh?.type === 'donation' && (<>
          <div className="card">
            <h2>{rupees(fresh.amount)} from {fresh.donor}</h2>
            <p className="text-muted">{ago(fresh.createdAt)}{fresh.mode === 'demo' ? ', demo payment' : ''}</p>
            {fresh.pooled > 0 && <p className="mt-2">{rupees(fresh.pooled)} is waiting for the next verified need.</p>}
            <button className="btn btn-quiet no-print mt-3" onClick={() => window.print()}>{t('Print acknowledgement')}</button>
            <p className="mt-2 text-sm text-muted">{t('This is an acknowledgement, not a tax-exemption certificate.')}</p>
          </div>
          {fresh.items.map((it) => (
            <div key={it.need.id} className="card space-y-3">
              <h3>{rupees(it.amount)} to {t(it.need.label).toLowerCase()} at {it.need.place}</h3>
              <Journey status={it.need.status} />
              <Meter value={it.need.delivered} max={it.need.quantity} label="Delivered" />
              <p className="text-sm">{it.need.delivered} of {it.need.quantity} {it.need.unit} delivered</p>
              {it.shipments.map((s) => <p key={s.code} className="flex flex-wrap items-center gap-2 text-sm"><Status value={s.status} />{s.code}, {s.qty - s.remaining} / {s.qty} {t('confirmed')}{s.status === 'verified' && s.distance != null ? `, confirmed ${s.distance} m from the drop point` : ''}</p>)}
            </div>
          ))}
        </>)}
        {fresh?.type === 'need' && (
          <div className="card space-y-4">
            <h2>{t(fresh.need.label)}: {fresh.need.quantity} {config?.categories[fresh.need.category]?.unit}</h2>
            {fresh.need.status === 'rejected' ? <p className="text-critical">{t('An NGO reviewed this report and could not verify it.')}</p> : <Journey status={fresh.need.status} />}
            {fresh.shipments.map((s) => (
              <div key={s.code} className="rounded-xl bg-tint p-3">
                <p className="flex flex-wrap items-center gap-2"><Status value={s.status} />{s.code}, {s.qty - s.remaining} / {s.qty} {t('confirmed')}</p>
                {s.token && fresh.need.category !== 'rescue' && <CountForm key={s.round} s={s} side="camp" />}
                {s.token && (s.requested?<p>Independent check requested.</p>:<button className="btn btn-quiet" onClick={async()=>{
                  if(!window.confirm('Request an independent check before credit? No name is collected. This request is linked to the shipment and logged.'))return;
                  try{await api('/shipments/'+s.id+'/concern',{body:{round:s.round,token:s.token}});notify('Check requested.')}catch(e){notify(e.message)}
                }}>Report a discrepancy without a name</button>)}
                {s.otp && (s.myCount != null || fresh.need.category === 'rescue') && <p className="mt-2">{t('Delivery code:')} <strong className="font-display text-2xl tracking-widest">{s.otp}</strong><br /><span className="text-sm">{t('Tell the volunteer only after you receive the supplies.')}</span></p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </Page>
  );
}
