import {useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api.js';
import {Page} from '../components/ui.jsx';

export default function Judge(){
  const [step,set]=useState(0),[result,save]=useState(null),[busy,lock]=useState(false),[error,show]=useState('');
  const events=['Donor funds 10 food kits at ₹500 each.','Volunteer records 8 kits.','Camp independently records 7 kits.','Server rejects approval of 8 kits.','NGO confirms 7 kits. Three remain open.'];
  const titles=['A donor funds ten kits','What did the volunteer hand over?','What did the camp receive?','Can the NGO approve eight?','The server blocked eight','The donor sees seven confirmed'];
  const actions=['Open the handover','Record volunteer count · 8','Record camp count · 7','Try approving 8','Confirm 7 kits'];
  async function advance(){
    show('');
    if(step<3){set(step+1);return}
    lock(true);
    try{
      const out=await api('/judge',{body:{units:step===3?8:7}});
      if(step===3)throw Error('Unexpected approval. Stop the exercise.');
      save(out);set(5);
    }catch(e){
      if(step===3&&e.status===400&&e.message.startsWith('Blocked.'))set(4);
      else show(e.message);
    }finally{lock(false)}
  }
  return <Page title="The missing kits" intro="One-minute judge demo · Fictional records · No sign-in or shared inventory changes">
    <div className="grid lg:grid-cols-[1.45fr_1fr] gap-5">
      <section className="rounded-2xl bg-[#10263a] p-6 text-white space-y-5" aria-live="polite">
        <p className="font-bold text-[#83efd2]">CAMP A / STEP {step+1} OF 6</p>
        <h2 className="!text-3xl">{titles[step]}</h2>
        <div className="grid grid-cols-3 gap-2">{['Sent','Volunteer','Camp'].map((v,i)=><div key={v} className="border-b border-white/25 pb-3"><p className="text-sm">{v}</p><p className="text-4xl font-display font-bold">{[10,step>=2?8:'–',step>=3?7:'–'][i]}</p></div>)}</div>
        <p>{['₹5,000 covers this order. The donor needs a record of what arrives.','The volunteer records a count before seeing the camp’s count.','The camp uses its own private report. Neither count can overwrite the other.','The QR, photo, location and recipient code pass in this example. Test the approval limit on the server.','Both parties account for seven. One kit is disputed and two are missing.'][step]??('Confirmed '+result?.accepted+'/10 · Outstanding '+result?.remaining+' · Total spent ₹5,000. The remaining kits stay on the original order.')}</p>
        {step<5&&<button className="btn bg-[#83efd2] !text-[#10263a]" disabled={busy} onClick={advance}>{busy?'Checking…':actions[step]}</button>}
        {error&&<p role="alert">{error}</p>}
        {step===5&&<p className="text-[#83efd2]">A sampled or reported delivery would also need an independent auditor before credit.</p>}
      </section>
      <section className="card space-y-4"><h2>Demo history</h2>
        {events.slice(0,Math.max(1,step)).map((e,i)=><p className="border-b border-line pb-3" key={i}>{i+1}. {e}</p>)}
        <button className="btn btn-quiet" disabled={busy} onClick={()=>{set(0);save(null);show('')}}>Restart demo</button>
      </section>
    </div>
    <p className="my-5 text-muted">The counts are scripted. Both approval attempts use the same server rule as shipment reviews. This history stays on this page.</p>
    <div className="flex flex-wrap gap-2"><a href="/judge.mp4" className="btn btn-quiet">Watch 60s video</a>{[['walkthrough','Change the counts'],['practice','Try the timed exercise'],['pilot','Analyse pilot files'],['login','Explore staff roles'],['transparency','Inspect the ledger']].map(([url,name])=><Link className="btn btn-quiet" key={url} to={'/'+url}>{name}</Link>)}</div>
  </Page>
}
