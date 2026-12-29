import Auditor from './Auditor.jsx';
import { CountForm, Balance } from '../components/Handover.jsx';
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api, session, useLive } from '../api.js';
import MapView from '../components/MapView.jsx';
import Scanner from '../components/Scanner.jsx';
import { ago, Empty, Page, Problem, rupees, Status, Urgency, useApp } from '../components/ui.jsx';
import { routeOrder } from '../../server/logic.js';

/** Run an API action and show the outcome. */
function useAct() {
  const { notify } = useApp();
  return (path, options = { method: 'POST' }) => api(path, options).catch((e) => { notify(e.message); throw e; });
}
const Section = ({ title, count, children, empty }) => (
  <section className="mb-8">
    <h2 className="mb-3">{title}{count != null && <span className="chip ml-2 align-middle">{count}</span>}</h2>
    {count === 0 ? <Empty>{empty}</Empty> : children}
  </section>
);

function Evidence({ url }) {
  const { notify } = useApp();
  const [preview, setPreview] = useState('');
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const show = async () => {
    if (preview) { setPreview(''); return; }
    if (!url.startsWith('/uploads/')) { window.open(url, '_blank', 'noopener,noreferrer'); return; }
    try {
      const response = await fetch(url, { headers: { Authorization: 'Bearer ' + session.get()?.token } });
      if (!response.ok) throw new Error();
      setPreview(URL.createObjectURL(await response.blob()));
    } catch { notify('Could not load this photo. Check your connection and sign-in.'); }
  };
  return <><button type="button" className="font-bold text-brand underline" onClick={show}>{preview ? 'Hide photo' : 'View photo'}</button>
    {preview && <img alt="Evidence for this review" src={preview} className="max-h-64 rounded-lg" />}</>;
}

/* ---------- NGO ---------- */
function VerifyCard({ n }) {
  const act = useAct();
  const [cost, setCost] = useState(n.unitCost);
  return (
    <article className="card space-y-2">
      <div className="flex flex-wrap justify-between gap-2"><h3>{n.label}: {n.quantity} {n.unit}</h3><Urgency need={n} /></div>
      <p className="text-sm text-muted">{n.place}, {n.people} people, {ago(n.createdAt)}, via {n.source}</p>
      {n.possibleDuplicate && <p className="text-critical">Possible duplicate report. Check nearby requests before verifying.</p>}
      {n.description && <p className="break-words">{n.description}</p>}
      <p className="text-sm">Reporter: {n.reporter?.name || 'not given'} {n.reporter?.phone && <a className="text-brand underline" href={`tel:${n.reporter.phone}`}>{n.reporter.phone}</a>}</p>
      {n.photo && <Evidence url={n.photo} />}
      {n.category !== 'rescue' && <label className="field">Estimated cost per unit (₹)<input className="input" type="number" min="1" value={cost} onChange={(e) => setCost(e.target.value)} /></label>}
      <div className="flex gap-2">
        <button className="btn btn-primary" onClick={() => act(`/needs/${n.id}/verify`, { body: { approve: true, unitCost: +cost } })}>Verify</button>
        <button className="btn btn-quiet" onClick={() => act(`/needs/${n.id}/verify`, { body: { approve: false } })}>Reject</button>
      </div>
    </article>
  );
}
function OrderCard({ n, suppliers }) {
  const act = useAct();
  const max = Math.min(n.unitCost ? Math.floor((n.raised - n.spent) / n.unitCost) : n.quantity, n.quantity - n.pledged - n.ordered);
  const [qty, setQty] = useState(max);
  const [supplier, setSupplier] = useState('');
  return (
    <form className="card space-y-2" onSubmit={(e) => { e.preventDefault(); act('/shipments', { body: { needId: n.id, qty: +qty, supplierId: supplier || suppliers[0]?.id } }); }}>
      <h3>{n.label} at {n.place}</h3>
      <p className="text-sm text-muted">Up to {max} {n.unit} can be ordered now{n.unitCost ? ` (${rupees(n.unitCost)} each)` : ''}.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="field">Quantity<input className="input" type="number" min="1" max={max} value={qty} onChange={(e) => setQty(e.target.value)} /></label>
        {n.unitCost > 0 && <label className="field">Supplier<select className="input" value={supplier} onChange={(e) => setSupplier(e.target.value)}>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
      </div>
      <button className="btn btn-primary">{n.unitCost ? 'Place order' : 'Send volunteers'}</button>
    </form>
  );
}
function ReviewCard({ s }) {
  const act = useAct();
  const evidenceOK = s.proof?.problems?.length && s.proof.problems.every(p =>
    ['Volunteer and camp counts differ','Partial delivery'].includes(p));
  const max = evidenceOK ? (s.balance?.agreed ?? 0) : 0;
  const [units, setUnits] = useState(s.balance?.agreed ?? s.remaining);
  const [note, setNote] = useState('');
  return (
    <article className="card space-y-2 !border-critical">
      <h3>{s.code}: {s.need.label} at {s.need.place}</h3>
      {s.proof.simulated && <span className="chip">Training case</span>}
      <p className="font-bold">Review priority {s.risk.score}/100</p>
      <ul className="list-inside list-disc text-critical">{s.risk.factors.map(f => <li key={f.reason}>+{f.weight} {f.reason}</li>)}</ul>
      <p className="text-sm text-muted">Rule weights help sort cases. They do not estimate fraud probability.</p>
      <p className="text-sm">Volunteer: {s.volunteerName}. {s.proof.photo && <Evidence url={s.proof.photo} />}</p>
      {!!s.auditReasons?.length && <p>Independent check required before credit.</p>}
      {s.balance && <>
        <p>Volunteer reported {s.counts.driver}. Camp reported {s.counts.camp}.</p>
        <Balance value={s.balance} />
        <p className="text-sm">Only the quantity both parties reported can be credited. Unconfirmed units stay open.</p>
        {!!max && <label className="field">Units confirmed after review<input className="input" type="number" min="1" max={max} value={units} onChange={e => setUnits(e.target.value)} /></label>}
      </>}
      {!max && <p>Send back for a fresh handover. Missing agreement or failed evidence checks prevent approval.</p>}
      <label className="field">Reason (public)<input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" disabled={!note.trim() || !Number.isInteger(+units) || +units < 1 || +units > max} onClick={() => act(`/shipments/${s.id}/review`, { body: { approve: true, units: +units, round: s.round, note } })}>Confirm {units} units</button>
        <button className="btn btn-quiet" disabled={!note} onClick={() => act(`/shipments/${s.id}/review`, { body: { approve: false, round: s.round, note } })}>Send back</button>
      </div>
    </article>
  );
}
function QrButton({ s }) {
  const act = useAct();
  const [qr, setQr] = useState(null);
  return (
    <div>
      <button className="btn btn-quiet" onClick={() => (qr ? setQr(null) : act(`/shipments/${s.id}/qr`, {}).then(setQr))}>{qr ? 'Hide QR label' : 'Show QR label'}</button>
      {qr && <div className="mt-2 inline-block rounded-xl bg-white p-3 text-center text-black"><img src={qr.image} alt={`QR label for ${qr.code}`} className="size-48" /><strong>{qr.code}</strong><button type="button" className="mt-1 block w-full cursor-pointer text-sm underline" onClick={() => navigator.clipboard?.writeText(qr.text)}>Copy QR text</button></div>}
    </div>
  );
}
function ShipmentRow({ s, children }) {
  return (
    <article className="card space-y-2">
      <div className="flex flex-wrap justify-between gap-2"><h3>{s.code}: {s.qty} {s.need.unit}</h3><Status value={s.status} /></div>
      <p className="text-sm text-muted">{s.need.label} to {s.need.place}. From {s.supplierName}{s.cost ? `, ${rupees(s.cost)}` : ''}{s.volunteerName ? `. Carried by ${s.volunteerName}` : ''}.</p>
      {s.confirmed > 0 && <p>{s.confirmed} confirmed, {s.remaining} remaining.</p>}
      {children}
    </article>
  );
}

function SmsTester() {
  const { notify } = useApp();
  const [text, setText] = useState('NEED water 200 40 23.2599,77.4126 near community hall');
  return (
    <form className="card grid gap-2" onSubmit={(e) => { e.preventDefault(); api('/sms', { body: { Body: text, From: 'simulator' } }).then((r) => notify(r.reply)).catch((x) => notify(x.message)); }}>
      <p className="text-sm text-muted">Simulates a text message from a phone with no internet. Format: NEED item quantity people lat,lng note.</p>
      <input className="input" aria-label="SMS text" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn btn-quiet justify-self-start">Send test SMS</button>
    </form>
  );
}

function NgoView() {
  const act = useAct();
  const { config, user } = useApp();
  const needs = (useLive('/needs').data ?? []).filter(n=>!user.region || n.campaignId===user.region);
  const shipments = (useLive('/shipments').data ?? []).filter(s=>!user.region || s.need.campaignId===user.region);
  const suppliers = (useLive('/suppliers').data ?? []).filter(s=>!user.region || user.region===s.region);
  const pledges = (useLive('/pledges').data ?? []).filter(p=>!user.region || p.need.campaignId===user.region);
  const unverified = needs.filter((n) => n.status === 'reported');
  const flagged = shipments.filter((s) => s.status === 'flagged').sort((a,b)=>b.risk.score-a.risk.score);
  const orderable = needs.filter((n) => n.verified && Math.min(n.unitCost ? Math.floor((n.raised - n.spent) / n.unitCost) : n.quantity, n.quantity - n.pledged - n.ordered) > 0);
  return (<>
    {shipments.filter(s=>s.campAlert).map(s=><article key={s.id} className="card mb-4 !border-high">
      <h3>Camp response overdue · {s.code}</h3>
      <p>{s.need.place} · {s.volunteerName} requested help. No units credited this round. Contact the camp to sync its private count.</p>
      {s.contact?.phone && <a className="btn btn-quiet" href={'tel:'+s.contact.phone}>Call camp</a>}
      <button className="btn btn-quiet" onClick={()=>{if(window.confirm('Confirm all outstanding goods have returned before cancelling this attempt.'))act('/shipments/'+s.id+'/restart',{body:{round:s.round}})}}>Confirm return and restart</button>
    </article>)}
    {flagged.length > 0 && <Section title="Deliveries to review" count={flagged.length}><div className="grid gap-4 md:grid-cols-2">{flagged.map((s) => <ReviewCard key={s.id + s.round} s={s} />)}</div></Section>}
    <Section title="Reports to verify" count={unverified.length} empty="No reports waiting. New ones appear here instantly."><div className="grid gap-4 md:grid-cols-2">{unverified.map((n) => <VerifyCard key={n.id} n={n} />)}</div></Section>
    <Section title="Ready to order" count={orderable.length} empty="Orders appear here once a need has funding."><div className="grid gap-4 md:grid-cols-2">{orderable.map((n) => <OrderCard key={`${n.id}-${n.ordered}-${n.raised}`} n={n} suppliers={suppliers} />)}</div></Section>
    <Section title="Goods pledged" count={pledges.length} empty="No goods pledges waiting.">
      <div className="grid gap-4 md:grid-cols-2">{pledges.map((p) => <article key={p.id} className="card space-y-2"><h3>{p.qty} {p.need.unit} for {p.need.place}</h3><p className="text-sm">{p.donorName}, {p.contact}</p><button className="btn btn-primary" onClick={() => act(`/pledges/${p.id}/receive`)}>Mark received</button></article>)}</div>
    </Section>
    <Section title="All shipments" count={shipments.length} empty="No shipments yet.">
      <div className="grid gap-4 md:grid-cols-2">{shipments.map((s) => <ShipmentRow key={s.id} s={s}>{s.status !== 'verified' && <QrButton s={s} />}
        {!s.campAlert && ['in_transit', 'awaiting_stock'].includes(s.status) && <button className="btn btn-quiet" onClick={() => {
          if (window.confirm(s.status === 'awaiting_stock' ? 'Are the remaining units physically ready for pickup?' : 'Discard both counts and require a new pickup?'))
            act(`/shipments/${s.id}/restart`, { body: { round: s.round } });
        }}>{s.status === 'awaiting_stock' ? 'Release ' + s.remaining + ' units for pickup' : 'Restart handover'}</button>}</ShipmentRow>)}</div>
    </Section>
    {config?.demo && <Section title="SMS intake"><SmsTester /></Section>}
  </>);
}

/* ---------- supplier ---------- */
function SupplierView() {
  const act = useAct();
  const { user:viewer } = useApp();
  const shipments = (useLive('/shipments').data ?? []).filter(s=>!viewer.region || s.need.campaignId===viewer.region);
  return (
    <Section title="Your orders" count={shipments.length} empty="Orders from NGOs will appear here.">
      <div className="grid gap-4 md:grid-cols-2">{shipments.map((s) => (
        <ShipmentRow key={s.id} s={s}>
          {s.status === 'ordered' && <button className="btn btn-primary" onClick={() => act(`/shipments/${s.id}/dispatch`)}>Mark packed and dispatched</button>}
          {s.status !== 'verified' && <QrButton s={s} />}
        </ShipmentRow>
      ))}</div>
    </Section>
  );
}

/* ---------- volunteer ---------- */
function DeliverForm({ s }) {
  const { notify, config } = useApp();
  const [pretend, setPretend] = useState(false);
  const [qr, setQr] = useState('');
  const [otp, setOtp] = useState('');
  const [photo, setPhoto] = useState(null);
  const [state, setState] = useState({});
  async function submit(e) {
    e.preventDefault();
    setState({ busy: 'Reading GPS…' });
    const send = async (p) => {
      const form = new FormData();
      form.set('round', s.round); form.set('qr', qr); form.set('otp', otp); form.set('lat', p.coords.latitude); form.set('lng', p.coords.longitude);
      if (photo) form.set('photo', photo);
      setState({ busy: 'Sending proof…' });
      try {
        const r = await api(`/shipments/${s.id}/deliver`, { form });
        notify(r.status==='audit_pending'?'Awaiting independent check.':r.status === 'verified' ? 'Delivery verified.' : `Flagged: ${r.problems.join(', ')}`);
        setState({});
      } catch (x) { setState({ error: x.message }); }
    };
    if (config?.demo && pretend) return send({ coords: { latitude: s.need.lat, longitude: s.need.lng } });
    navigator.geolocation.getCurrentPosition(send, () => setState({ error: 'Location access is required to confirm a delivery.' }), { enableHighAccuracy: true, timeout: 15000 });
  }
  return (
    <form onSubmit={submit} className="grid gap-3 border-t border-line pt-3">
      <Scanner value={qr} onChange={setQr} />
      <label className="field">Recipient’s 4-digit code<input className="input" inputMode="numeric" pattern="\d{4}" maxLength="4" required value={otp} onChange={(e) => setOtp(e.target.value)} /></label>
      <label className="field">Photo of the handover<input className="input" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(e) => setPhoto(e.target.files[0])} /></label>
      {config?.demo && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-brand" checked={pretend} onChange={(e) => setPretend(e.target.checked)} />Demo only: pretend I am at the drop point</label>}
      <Problem error={state.error} />
      <button className="btn btn-primary" disabled={!qr || !!state.busy}>{state.busy || 'Confirm delivery'}</button>
    </form>
  );
}
function VolunteerView() {
  const act = useAct();
  const { user:viewer } = useApp();
  const shipments = (useLive('/shipments').data ?? []).filter(s=>!viewer.region || s.need.campaignId===viewer.region);
  const [here, setHere] = useState(null);
  const available = shipments.filter((s) => s.status === 'dispatched');
  const mine = shipments.filter((s) => s.status === 'in_transit');
  const stops = mine.map((s) => ({ ...s.need, id: s.id, code: s.code }));
  const ordered = stops.length ? routeOrder(here ?? stops[0], stops) : [];
  const done = shipments.filter((s) => ['verified', 'flagged'].includes(s.status));
  return (<>
    <p className="card mb-5"><strong>Delivery history</strong> · {done.filter(s=>s.status==='verified').length} verified · {mine.length} in transit · {done.filter(s=>s.status==='flagged').length} under review. A review does not imply fault.</p>
    <Section title="Your route" count={mine.length} empty="Pick up a delivery below to start.">
      <button className="btn btn-quiet mb-3" onClick={() => navigator.geolocation.getCurrentPosition((p) => setHere({ lat: p.coords.latitude, lng: p.coords.longitude }))}>Order stops from where I am</button>
      <MapView height="18rem" points={ordered} route={here ? [here, ...ordered] : ordered} popup={(p) => p.place} />
      <div className="mt-4 grid gap-4 md:grid-cols-2">{ordered.map((stop, i) => {
        const s = mine.find((x) => x.id === stop.id);
        return (
          <ShipmentRow key={s.id} s={s}>
            <p><strong>Stop {i + 1}.</strong> {s.contact?.name} {s.contact?.phone && <a className="text-brand underline" href={`tel:${s.contact.phone}`}>{s.contact.phone}</a>}</p>
            <a className="btn btn-quiet" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${s.need.lat},${s.need.lng}`}>Directions</a>
            {s.need.category !== 'rescue' && <CountForm key={s.round} s={s} side="driver" />}
            {(s.need.category === 'rescue' || s.myCount != null) && <>
              <p className="text-sm">Ask the camp to open its private report and save its count. Proof submission requires a connection.</p>
              {s.need.category !== 'rescue' && (s.campAlert ? <p role="status">NGO follow-up requested. The camp can still submit its count.</p> :
                <button className="btn btn-quiet" onClick={()=>act('/shipments/'+s.id+'/escalate',{body:{round:s.round}})}>Camp unresponsive · request NGO help</button>)}
              <DeliverForm key={'proof' + s.round} s={s} />
            </>}
          </ShipmentRow>
        );
      })}</div>
    </Section>
    <Section title="Waiting for a volunteer" count={available.length} empty="Nothing is waiting right now.">
      <div className="grid gap-4 md:grid-cols-2">{available.map((s) => <ShipmentRow key={s.id} s={s}><button className="btn btn-primary" onClick={() => act(`/shipments/${s.id}/claim`)}>I will deliver this</button></ShipmentRow>)}</div>
    </Section>
    {done.length > 0 && <Section title="Your history" count={done.length}><div className="grid gap-4 md:grid-cols-2">{done.map((s) => <ShipmentRow key={s.id} s={s} />)}</div></Section>}
  </>);
}

/* ---------- donor + admin ---------- */
function DonorView() {
  const list = useLive('/my/donations').data ?? [];
  return (
    <Section title="Your donations" count={list.length} empty={<>No donations yet. <Link className="text-brand underline" to="/donate">Make one</Link>.</>}>
      <div className="grid gap-3">{list.map((d) => <Link key={d.id} to={`/track/${d.code}`} className="card flex flex-wrap items-center justify-between gap-2 hover:!border-brand"><strong>{rupees(d.amount)}</strong><span className="text-muted">{d.code}, {ago(d.createdAt)}</span></Link>)}</div>
    </Section>
  );
}
function Approvals() {
  const act = useAct();
  const pending = useLive('/admin/pending').data ?? [];
  return (
    <Section title="Organisations to approve" count={pending.length} empty="No approvals waiting.">
      <div className="grid gap-3">{pending.map((u) => <article key={u.id} className="card flex flex-wrap items-center justify-between gap-2"><div><strong>{u.name}</strong><p className="text-sm text-muted">{u.role}, {u.email}</p></div><button className="btn btn-primary" onClick={() => act(`/admin/users/${u.id}/approve`)}>Approve</button></article>)}</div>
    </Section>
  );
}

export default function Dashboard() {
  const { user } = useApp();
  if (!user) return <Navigate to="/login" replace />;
  const title = { auditor:'Auditor desk', admin: 'Admin desk', ngo: 'NGO desk', supplier: 'Supplier desk', volunteer: 'Volunteer desk', donor: 'Donor desk' }[user.role];
  return (
    <Page key={user.id} title={title} intro={`Signed in as ${user.name}. This page updates live.`} actions={<button className="btn btn-quiet" onClick={() => session.set(null)}>Sign out</button>}>
      {user.region && <Link className="btn btn-primary mb-5" to={'/operations/'+user.region+'?team=1'}>Open regional transfers</Link>}
      {user.role === 'admin' && <><Approvals /><p className="card mb-8">The tamper demonstration is on the <Link className="font-bold text-brand underline" to="/transparency">Transparency page</Link>.</p><NgoView /></>}
      {user.role === 'auditor' && <Auditor />}
      {user.role === 'ngo' && <NgoView />}
      {user.role === 'supplier' && <SupplierView />}
      {user.role === 'volunteer' && <VolunteerView />}
      {user.role === 'donor' && <DonorView />}
    </Page>
  );
}
