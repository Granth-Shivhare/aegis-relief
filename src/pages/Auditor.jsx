import {useState} from 'react';
import {api,useLive} from '../api.js';
import {Problem} from '../components/ui.jsx';

function Check({item}) {
  const [value,set]=useState(''),[error,show]=useState(''),[busy,lock]=useState(false);
  async function submit(accept){
    lock(true);
    try{await api('/audits/'+item.id,{body:{round:item.round,accept,checked:Number(value)}})}
    catch(e){show(e.message)}finally{lock(false)}
  }
  return <article className="card space-y-3">
    <h3>{item.place} · {item.code}</h3>
    <p>{item.reasons.join(' · ')}</p>
    <p>Volunteer {item.counts.driver} · Camp {item.counts.camp} · Proposed {item.units} · Distance {item.distance} m</p>
    <label className="field">Quantity independently checked<input type="number" className="input" min="0" value={value} onChange={e=>set(e.target.value)}/></label>
    <div className="flex flex-wrap gap-2">
      <button className="btn btn-primary" disabled={busy||Number(value)!==item.units} onClick={()=>submit(true)}>Confirm independent check</button>
      <button className="btn btn-quiet" disabled={busy} onClick={()=>submit(false)}>Return without credit</button>
    </div>
    <Problem error={error}/>
  </article>
}
export default function Auditor(){
  const {data,error}=useLive('/audits');
  return <section className="space-y-4"><h2>Independent delivery checks</h2>
    <p>Check the camp register or contact a separate witness before confirming. A hold is a request for review. Returned cases require fresh evidence and another audit.</p>
    <Problem error={error}/>
    {data?.length===0&&<p className="card">No deliveries awaiting an independent check.</p>}
    {data?.map(item=><Check key={item.id+'-'+item.round} item={item}/>)}
  </section>
}
