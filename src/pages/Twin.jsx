import {useState,useMemo} from 'react';
import {Link} from 'react-router-dom';
import {simulate,goods,bridges,depots,label,roads} from '../twin.js';
import {rupees} from '../components/ui.jsx';
import Imagery from './Imagery.jsx';

const x=i=>58+(i%9)*72+(i%9>4?48:0),y=i=>46+Math.floor(i/9)*68;
const point=i=>x(i)+','+y(i);
const defaults={closed:[],horizon:24,surge:0,sos:null,fleet:18,kind:0};
const color=c=>c.isolated?'#9faebf':c.hours<12?'#ff907b':c.short?'#ffcf73':'#75e5ca';
export default function Twin(){
  const [settings,set]=useState(defaults),[focus,pick]=useState(5),[approved,approve]=useState(false);
  const {closed,horizon,surge,sos,fleet,kind}=settings;
  const {camps,trips,before,after,gap}=useMemo(()=>simulate(settings),[settings]);
  const camp=camps[focus],trip=trips.find(t=>t.camp===focus);
  function change(patch){set({...settings,...patch});approve(false);}
  function save(){
    const url=URL.createObjectURL(new Blob([JSON.stringify({simulation:true,settings,resource:goods[kind],approved,before,after,trips:trips.map(t=>({...t,route:t.path.map(label)})),camps},null,2)],{type:'application/json'}));
    Object.assign(document.createElement('a'),{href:url,download:'training-dispatch.json'}).click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <div className="mx-auto max-w-6xl px-4 py-8 space-y-5">
    <div className="flex flex-wrap justify-between items-center gap-3"><div>
      <p className="text-brand font-bold">BHOPAL FLOOD DRILL · FICTIONAL NETWORK</p>
      <h1 className="!text-4xl my-1">Disaster digital twin</h1>
      <p className="text-muted">Plan one delivery wave. Close a bridge or select a camp to test an SOS. No real dispatches.</p>
    </div><button className="btn btn-quiet" onClick={()=>{change(defaults);pick(5)}}>Reset drill</button></div>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {Object.entries({'Supply':goods,'Forecast':[12,24,48].map(v=>v+' hours'),'Extra demand':[0,25,50,100].map(v=>v+'%'),'Trucks & drivers':[6,12,18]}).map(([title,options],i)=>
        <label className="field" key={title}>{title}<select className="input" value={[goods[kind],horizon+' hours',surge+'%',fleet][i]} onChange={e=>change({[['kind','horizon','surge','fleet'][i]]:i?parseInt(e.target.value):e.target.selectedIndex})}>{options.map(v=><option key={v}>{v}</option>)}</select></label>)}
    </div>
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <section className="bg-[#10263a] text-white rounded-2xl overflow-hidden">
        <div className="flex flex-wrap gap-2 items-center px-4 pt-4">
          {bridges.map((b,i)=><button key={b} aria-pressed={closed.includes(b)} className={'rounded-lg px-3 py-2 font-bold '+(closed.includes(b)?'bg-[#ff907b] text-black':'bg-white/15')} onClick={()=>change({closed:closed.includes(b)?closed.filter(v=>v!==b):[...closed,b]})}>{closed.includes(b)?'Reopen':'Close'} {i?'south':'north'} bridge</button>)}
          <span className="ml-auto" role="status">{camps.filter(c=>c.isolated).length} isolated</span>
        </div>
        <svg viewBox="0 0 740 432" className="w-full" aria-label="54 numbered camps on simulated roads">
          <path d="M398 0 Q380 105 409 216 T398 432" fill="none" stroke="#1c5875" strokeWidth="38"/>
          {roads().map(([a,b])=><line key={a+'-'+b} x1={x(a)} y1={y(a)} x2={x(b)} y2={y(b)} stroke={closed.includes(a)&&b===a+1?'#fa826d':'#446078'} strokeWidth="4" strokeDasharray={closed.includes(a)&&b===a+1?'6 5':''}/>)}
          {trips.map(t=><polyline key={t.id} points={t.path.map(point).join(' ')} fill="none" stroke="#6ef0da" opacity=".32" strokeWidth="4"/>)}
          {trip&&<polyline points={trip.path.map(point).join(' ')} fill="none" stroke="white" strokeWidth="6"/>}
          {camps.map(c=><g key={c.i} transform={'translate('+point(c.i)+')'} className="cursor-pointer" onClick={()=>pick(c.i)}>
            <title>{label(c.i)+' · '+c.hours.toFixed(1)+' hours left'}</title>
            {focus===c.i&&<circle r="24" stroke="white" strokeWidth="3" fill="none"/>}
            <rect x="-17" y="-17" width="34" height="34" rx={depots.includes(c.i)?4:17} fill={color(c)}/>
            <text textAnchor="middle" y="5" fill="#10263a" fontSize="15" fontWeight="bold">{c.i+1}</text>
            {sos===c.i&&<text y="-22" textAnchor="middle" fill="white" fontWeight="bold">SOS</text>}
          </g>)}
          {approved&&trips.filter(t=>t.path.length>1).map(t=><circle key={t.id} r="6" fill="white" stroke="#10263a" strokeWidth="2"><animateMotion dur={t.minutes/9+'s'} path={'M'+t.path.map(point).join(' L')} repeatCount="1" fill="freeze"/></circle>)}
        </svg>
        <div className="px-5 pb-4 flex flex-wrap gap-x-5 text-sm"><span className="text-[#ff907b]">● Under 12 h</span><span className="text-[#ffcf73]">● Short by {horizon} h</span><span className="text-[#75e5ca]">● Covered</span><span>■ Depot</span><span>Grey = isolated</span></div>
      </section>
      <section className="card space-y-3">
        <label className="field">Camp forecast<select className="input" value={focus} onChange={e=>pick(+e.target.value)}>{camps.map(c=><option key={c.i} value={c.i}>{label(c.i)} · {c.hours.toFixed(1)} h left</option>)}</select></label>
        <p className="text-muted">Last 3 days of use · {camp.history.join(' → ')}<br/>Expected daily use · {camp.rate.toFixed(1)}</p>
        <p className="font-display font-bold text-3xl">{camp.hours.toFixed(1)} h left</p>
        <p>{camp.stock} in stock. Short by {camp.short} at {horizon} hours before deliveries.</p>
        <div className="rounded-xl bg-tint p-3" aria-live="polite">{camp.isolated?'No open route. Escalate to the coordinator.':trip?<><strong>{trip.name} · Truck {trip.id+1} · {trip.minutes} min</strong><p>{trip.qty} of {trip.capacity} slots used · {camp.short-trip.qty} still short</p><p>{trip.path.map(label).join(' → ')}</p>{sos===focus?'SOS takes priority.':camp.hours<12?'Low cover doubles priority.':'Matched by quantity and travel time.'}</>:camp.short?'No truck assigned this wave.':'Enough stock for this window.'}</div>
        <button className="btn btn-quiet w-full" onClick={()=>change({sos:focus===sos?null:focus})}>{sos===focus?'Clear SOS':'Simulate SOS at '+label(focus)}</button>
        {sos!==null&&<button className="text-brand font-bold" onClick={()=>pick(sos)}>SOS {label(sos)} · {trips.find(t=>t.camp===sos)?.name||'Unreachable'}</button>}
      </section>
    </div>
    <section className="card space-y-4">
      <div className="flex flex-wrap justify-between gap-3 items-center"><div><h2>Dispatch comparison</h2><p>{gap} {goods[kind].toLowerCase()} short before dispatch · {trips.length} proposed trips</p></div>
      <button className="btn btn-primary" onClick={()=>approve(!approved)}>{approved?'Withdraw drill approval':'Approve & animate drill'}</button></div>
      <div className="overflow-x-auto"><table className="w-full text-left min-w-[530px]"><thead><tr>{['Plan','Units short','Gaps closed','Urgent camps served','Trip cost'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{[before,after].map((s,i)=><tr key={i} className={i?'text-brand font-bold bg-tint':''}><td className="p-2">{i?'Optimized':'Camp ID order'}</td><td>{s.remaining}</td><td>{s.covered}</td><td>{s.urgent}</td><td>{rupees(s.cost)}</td></tr>)}</tbody></table></div>
      <details><summary className="font-bold cursor-pointer">How the model works</summary>
        <p>Daily use weights the oldest through newest day 1, 2 and 3, then applies the demand increase. Each driver starts with one loaded truck at a square depot, separate from camp stock. Dijkstra finds open routes. Hungarian matching maximizes 100 points per unit delivered, doubled below 12 hours, minus one point per minute. One SOS adds a million points for a visit, even with zero cargo. The baseline fills camps in number order. Both use one visit per camp and ₹10 per minute including 5 minutes loading. Totals assume all trips finish. These estimates use synthetic data.</p></details>
      <div className="flex flex-wrap gap-2">{trips.map(t=><button className="btn btn-quiet !text-sm" key={t.id} onClick={()=>{pick(t.camp);document.querySelector('main svg[viewBox="0 0 740 432"]')?.scrollIntoView({block:'center'})}}>{t.name} → {label(t.camp)} · {t.qty}</button>)}</div>
      <button className="btn btn-quiet" onClick={save}>Export {approved?'approved plan':'draft'} (JSON)</button>
    </section>
    <Imagery/>
    <div className="flex flex-wrap gap-3"><Link className="btn btn-primary" to="/transparency">Review ledger alerts</Link><Link className="btn btn-quiet" to="/operations">Regional transfers</Link><Link className="btn btn-quiet" to="/report">Voice report</Link></div>
  </div>
}
