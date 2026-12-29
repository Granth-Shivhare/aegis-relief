import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Boxes, FileDown, RefreshCw, Truck } from 'lucide-react';
import { api, session, useLive } from '../api.js';
import { Loading, Page, Problem, rupees, useApp } from '../components/ui.jsx';
import { inventory, plan } from '../../server/operations.js';

const total = (rows, key) => rows.reduce((sum,row) => sum + row[key],0);
const route = (r,m) => r.camps.find(c=>c.id===m.from).name + ' to ' + r.camps.find(c=>c.id===m.to).name;
const volunteers = r => r.team.filter(u => u.role === 'volunteer');

function Exercise({ region }) {
  const [extra,setExtra] = useState(0);
  const [closed,setClosed] = useState(false);
  const [supply,setSupply] = useState(180);
  // A reproducible starting point, independent of the shared stock register.
  const snapshot = {moves:[], camps:region.camps.map((c,i)=>({...c,
    stock:[supply,90,100][i],target:[100,150+extra,120][i],daily:[30,50,40][i]}))};
  const camps = inventory(snapshot);
  const moves = plan(snapshot,closed?['1']:[]);
  const gap = total(camps,'short'), moved = total(moves,'qty');
  return <section className="grid gap-5 lg:grid-cols-[1.4fr_1fr]" aria-label="Simulation">
    <div className="card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2>Food kit simulator</h2>
        <button className="btn btn-quiet" onClick={()=>{setSupply(180);setExtra(0);setClosed(false);}}><RefreshCw size={16}/> Reset</button></div>
      <p className="text-muted">A training exercise in {region.city}. Adjust supplies or close a road. Shared inventory stays unchanged.</p>
      <label className="field">Depot stock · {supply} kits<input className="w-full accent-brand" type="range" min="100" max="240" step="5" value={supply} onChange={e=>setSupply(+e.target.value)}/></label>
      <label className="field">Extra demand at the school · {extra} kits<input className="w-full accent-brand" type="range" min="0" max="100" step="5" value={extra} onChange={e=>setExtra(+e.target.value)}/></label>
      <label className="flex items-center gap-3 font-bold"><input type="checkbox" className="size-5 accent-brand" checked={closed} onChange={e=>setClosed(e.target.checked)}/>Road to the school is blocked</label>
      <div className="space-y-4">{camps.map(c=><div key={c.id}>
        <div className="flex justify-between gap-2"><strong>{c.name}</strong><span>{c.stock} / {c.target} kits</span></div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-tint"><div className={'h-full '+(c.short?'bg-high':'bg-low')} style={{width:Math.min(100,100*c.stock/c.target)+'%'}}/></div>
      </div>)}</div>
    </div>
    <div className="rounded-2xl bg-[#17243c] p-6 text-white" aria-live="polite">
      <p className="font-bold text-[#83efd2]">Projected shortage</p>
      <div className="my-5 flex items-center gap-5 font-display text-5xl font-bold"><span>{gap}</span><ArrowRight aria-label="to"/><span className="text-[#83efd2]">{gap-moved}</span><span className="text-xl">kits</span></div>
      <p>Keep 100 kits at the depot. Serve the reachable camp with the fewest hours of stock first.</p>
      <div className="my-6 space-y-3 border-y border-white/20 py-5">
        {moves.map(m=><div key={m.to} className="flex items-center gap-3"><Truck size={21}/><strong>{m.qty} kits to {snapshot.camps[m.to].name.toLowerCase()}</strong></div>)}
        {!moves.length && <p>No surplus available for transfer.</p>}
        {closed && <p className="text-[#ffd197]">School excluded until the road reopens.</p>}
      </div>
      <p className="font-display text-3xl font-bold">{rupees(moved*500)}</p>
      <p className="mt-2 text-sm text-[#d6e0ee]">Illustrative purchase value of {moved} redistributed kits at ₹500 each. Transport costs are excluded. This is a projection, not field savings.</p>
    </div>
  </section>;
}

function Export({r}) {
  function download() {
    const rows = [['ReliefChain training report',r.city,r.hazard,new Date().toISOString()],
      ['Simulated INR raised','INR ordered','Verified shipments','Flagged shipments','Food kits transferred'],
      [r.totals.raised,r.totals.spent,r.totals.verified,r.totals.flagged,r.totals.transferred],[],['Camp','Stock','Target','Outgoing','Incoming','Short after commitments','Hours of cover'],
      ...r.inventory.map(c=>[c.name,c.stock,c.target,c.outgoing,c.incoming,c.short,c.hours]),
      [],['Transfer ID','Route','Kits','Status','Updated UTC','Received','Lost'],
      ...r.moves.map(m=>[m.id,route(r,m),m.qty,m.status,new Date(m.updatedAt).toISOString(),m.received??(m.status==='received'?m.qty:0),m.lost??0])];
    const csv = rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=url; a.download='ReliefChain-'+r.id+'-demo.csv'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  return <section className="card space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2>{r.city} sponsor report</h2>
      <div className="flex gap-2 print:hidden"><button className="btn btn-quiet" onClick={download}><FileDown size={18}/>CSV</button><button className="btn btn-primary" onClick={()=>window.print()}>Print / PDF</button></div></div>
    <p>Simulated data as of {new Date().toLocaleString('en-IN')}. Food stocks are separate from monetary donations.</p>
    <dl className="grid grid-cols-2 gap-4 lg:grid-cols-5">{[['Raised',rupees(r.totals.raised)],['Ordered',rupees(r.totals.spent)],['Verified shipments',r.totals.verified],['Under review',r.totals.flagged],['Kits transferred',r.totals.transferred]].map(([k,v])=><div key={k}><dt className="text-muted">{k}</dt><dd className="font-display text-2xl font-bold">{v}</dd></div>)}</dl>
    {r.inventory.map(c=><p key={c.id}>{c.name} · {c.stock} kits on hand against {c.target} required. {c.outgoing} committed out, {c.incoming} expected in.</p>)}
    <h3>Transfer history</h3>
    {!r.moves.length && <p>No transfers recorded in this exercise.</p>}
    {r.moves.map(m=><p key={m.id}>{route(r,m)} · {m.qty} kits · {m.status} {m.lost ? '· '+m.received+' received · '+m.lost+' lost · '+m.reason : ''} · {new Date(m.updatedAt).toLocaleString('en-IN')}</p>)}
  </section>;
}

function Desk({r, reload}) {
  const {user,config,notify} = useApp();
  const [volunteer,setVolunteer]=useState(volunteers(r)[0]?.id);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [receipts,setReceipts]=useState({});
  const staff = ['admin','ngo'].includes(user?.role) && (!user.region || user.region===r.id);
  async function run(task) {
    setBusy(true); setError('');
    try { await task(); reload(); } catch(e) {setError(e.message);} finally {setBusy(false);}
  }
  function signIn(u) {
    run(async()=>{
      const result=await api('/auth/login',{body:{email:u.email,password:config.demoPassword}});
      session.set(result); notify('Signed in as '+u.name);
    });
  }
  const act = body => run(()=>api('/regions/'+r.id+'/moves',{body}));
  const pending = r.moves.filter(m=>['reserved','moving'].includes(m.status));
  return <div className="space-y-5">
    <section className="card space-y-3">
      <h2>Choose a demo role</h2>
      <p>Reserve kits as the NGO, switch to the assigned volunteer for pickup, then return to the NGO to confirm receipt. Changes here affect the shared demo.</p>
      <div className="flex flex-wrap gap-2">{r.team.map(u=><button className={'btn '+(user?.id===u.id?'btn-primary':'btn-quiet')} aria-pressed={user?.id===u.id} key={u.id} disabled={busy||!config?.demo} onClick={()=>signIn(u)}>{u.role==='ngo'?'NGO':u.role==='donor'?'Sponsor':u.role} · {u.name}</button>)}</div>
      {user && <Link className="inline-block font-bold text-brand underline" to="/dashboard">Open {user.name}’s dashboard</Link>}
      <details><summary className="cursor-pointer font-bold">Camp lead tracking pages</summary>
        <p className="text-muted">Only fictional, preloaded requests are listed here. Open one after a volunteer claims a supply shipment.</p>
        {r.samples.map(n=><Link key={n.code} className="mr-4 inline-block py-2 text-brand underline" to={'/track/'+n.code}>{n.place}</Link>)}
      </details>

    </section>
    <div className="grid gap-4 md:grid-cols-3">{r.inventory.map(c=><article className="card space-y-2" key={c.id}>
      <h3>{c.name}</h3><p className="font-display text-3xl font-bold">{c.stock} <span className="text-lg text-muted">/ {c.target} kits</span></p>
      <p className={c.hours<48?'font-bold text-critical':'font-bold text-low'}>{c.hours} hours of cover</p>
      <p className="text-sm text-muted">At {c.daily} kits/day, excluding outgoing commitments. {c.outgoing} outgoing, {c.incoming} incoming.</p>
      <strong>{c.surplus?c.surplus+' available':c.short?c.short+' still needed':'Target covered or reserved'}</strong>
    </article>)}</div>
    <section className="card space-y-4">
      <h2>Food kit transfers</h2><Problem error={error}/>
      <p>Check roads and transport capacity before approval. Stock estimates assume constant daily use.</p>
      {staff && <label className="field max-w-sm">Assigned volunteer<select className="input" value={volunteer} onChange={e=>setVolunteer(e.target.value)}>{volunteers(r).map(u=><option value={u.id} key={u.id}>{u.name}</option>)}</select></label>}
      {r.proposals.map(m=><div key={m.from+m.to} className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <strong>{route(r,m)} · {m.qty} kits</strong>
        {staff?<button className="btn btn-primary" disabled={busy} onClick={()=>act({...m, action:'reserve',volunteerId:volunteer})}>Reserve {m.qty} kits</button>:<span>Awaiting NGO approval</span>}
      </div>)}
      {!r.proposals.length && <p>No further surplus can be assigned.</p>}
      {pending.map(m=><div key={m.id} className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
        <div className="mr-auto"><strong>{route(r,m)} · {m.qty} kits</strong><p>{m.status} · {r.team.find(u=>u.id===m.volunteerId)?.name}</p></div>
        {m.status==='reserved' && user?.id===m.volunteerId && <button className="btn btn-primary" disabled={busy} onClick={()=>act({action:'pickup',id:m.id})}>Pick up kits</button>}
        {staff && m.status==='moving' && <>
          <input className="input max-w-36" type="number" aria-label="Received quantity" placeholder="Received" value={receipts[m.id]??''} onChange={e=>{setError("");setReceipts({...receipts,[m.id]:e.target.value});}}/>
          <button className="btn btn-primary" disabled={busy} onClick={()=>act({action:'receive',id:m.id,qty:Number(receipts[m.id])})}>Confirm receipt</button>
          <button className="btn btn-quiet" disabled={busy || !receipts[m.id] || !Number.isInteger(+receipts[m.id]) || +receipts[m.id]<0 || +receipts[m.id]>=m.qty} onClick={()=>{
            const qty=+receipts[m.id];
            const reason=window.prompt('Record '+qty+' received and '+(m.qty-qty)+' lost? This closes the transfer. Enter a public reason without personal details.');
            if(reason?.trim())act({action:'record_loss',id:m.id,qty,reason});
          }}>Record confirmed loss</button></>}
        {staff && <button className="btn btn-quiet" disabled={busy} onClick={()=>{if(window.confirm('Confirm all kits are at the source depot?')) act({action:m.status==='reserved'?'cancel':'return',id:m.id});}}>{m.status==='reserved'?'Cancel reservation':'Confirm return'}</button>}
      </div>)}
      <p role="status">{r.totals.transferred} kits received across completed transfers. {r.totals.lost??0} kits lost.</p>
    </section>
  </div>;
}

export default function Operations() {
  const {id='bhopal'}=useParams();
  const go=useNavigate();
  const list=useLive('/regions');
  const {data:r,error,reload}=useLive('/regions/'+encodeURIComponent(id));
  const [params,setParams]=useSearchParams();
  const tab=params.has('team')?'Team & transfers':params.has('report')?'Sponsor report':'Simulator';
  const setTab=v=>setParams(v==='Simulator'?{}:v==='Sponsor report'?{report:'1'}:{team:'1'});
  if (error || list.error) return <Page title="Training exercises"><Problem error={error||list.error}/><Link to="/operations">Back to Bhopal</Link></Page>;
  if (!r || r.id!==id || !list.data) return <Loading/>;
  return <Page title={r.city+' · '+r.hazard+' exercise'} intro={list.data.length+' simulated regions and '+total(list.data,'count')+' food stores. All teams and incidents are fictional.'}
    actions={<select className="input max-w-full print:hidden" aria-label="Exercise location" value={id} onChange={e=>go('/operations/'+e.target.value+'?'+params.toString())}>{list.data.map(o=><option key={o.id} value={o.id}>{o.city}, {o.state} · {o.hazard}</option>)}</select>}>
    <div className="mb-5 flex flex-wrap items-center gap-2 print:hidden">
      {['Simulator','Team & transfers','Sponsor report'].map(v=><button key={v} className={'btn '+(tab===v?'btn-primary':'btn-quiet')} aria-pressed={tab===v} onClick={()=>setTab(v)}>{v}</button>)}
      <Link className="btn btn-quiet" to="/walkthrough">Delivery dispute</Link>
      <Link className="btn btn-quiet" to={'/needs?region='+r.id}><Boxes size={17}/> Local needs</Link>
    </div>
    {tab==='Simulator'?<Exercise key={id} region={r}/>:tab==='Sponsor report'?<Export r={r}/>:<Desk key={id} r={r} reload={reload}/>}
    {tab==='Simulator' && <div className="mt-5 flex flex-wrap gap-3">
      <a className="btn btn-quiet" href="/tour.mp4" target="_blank" rel="noreferrer">Watch the 60-second tour</a>
      <Link to="/practice" className="btn btn-quiet">Try a timed review</Link>
      <a className="btn btn-quiet" href={'https://wa.me/?text='+encodeURIComponent('Try this fictional relief exercise: '+location.origin+'/operations/'+r.id)} target="_blank" rel="noreferrer">Share exercise via WhatsApp</a>
    </div>}
  </Page>;
}
