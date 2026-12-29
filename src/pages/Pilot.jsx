import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Page} from '../components/ui.jsx';
import {parsePilot,stats} from '../pilot.js';

export default function Pilot(){
  const [sets,save]=useState([]),[error,show]=useState('');
  async function load(e){
    const files=[...e.target.files];e.target.value='';
    save([]);show('');
    try{
      const seen=new Set(),results=[];
      for(const [i,file] of files.entries()){
        if(file.size>20000)throw Error('Unexpected file size.');
        const data=parsePilot(await file.text()),key=JSON.stringify(data.map(({seconds,correct,closed,mode})=>[seconds,correct,closed,mode]));
        if(seen.has(key))throw Error('Repeated responses in file '+(i+1)+'. Select each participant once.');
        seen.add(key);results.push(data);
      }
      save(results);
    }catch(err){show(err.message)}
  }
  return <Page title="Delivery review pilot" intro="One completed CSV per participant. Files stay in this tab. No sample results are included.">
    <div className="space-y-5">
      <section className="card space-y-3 print:hidden">
        <h2>Run a paired test</h2>
        <p>Ask 5–10 volunteers or students for consent. Alternate which layout they use first. Let each person complete both sets once without coaching. Collect their CSV only with permission.</p>
        <Link to="/practice" className="btn btn-primary">Open timed exercise</Link>
        <label className="field">Select all current pilot files together<input className="input" type="file" accept=".csv" multiple onChange={load}/></label>
        {error&&<p role="alert">{error}</p>}
      </section>
      {!sets.length&&!error&&<p>No responses loaded. Participant testing is pending.</p>}
      {['Student','Relief worker','Other'].map(group=>{
        const people=sets.filter(rows=>rows[0].group===group);
        if(!people.length)return null;
        const rows=people.flat(),ratings=people.map(r=>+r[0].ease).filter(Boolean);
        return <section key={group} className="card space-y-4">
          <h2>{group} · {people.length} {people.length===1?'participant':'participants'} · {rows.length} tasks</h2>
          <p>{people.filter(r=>r[0].mode==='Messages').length} started with messages. Roles are self-reported.</p>
          <div className="grid gap-4 sm:grid-cols-2">
          {['Messages','Assisted'].map(mode=>{
            const s=stats(rows,mode);
            return <div className="rounded-xl bg-tint p-4" key={mode}><h3>{mode}</h3>
            <p>{s.right}/{rows.length/2} correct · {s.closed} false closures</p>
            <p>{s.median.toFixed(1)} s median · {s.mean.toFixed(1)} s average per task</p></div>
          })}</div>
          <p>Layout preference · {['Messages','Assisted','Neither','Skip'].map(v=>v+' '+people.filter(r=>r[0].preference===v).length).join(' · ')}</p>
          <p>Overall ease · {ratings.length?(ratings.reduce((a,b)=>a+b,0)/ratings.length).toFixed(1)+'/5 across '+ratings.length+' responses':'No rating'}</p>
        </section>
      })}
      {!!sets.length&&<><p>Each participant completed 20 related tasks. Results describe usability in this exercise. They cannot establish field impact or authenticate participants.</p><button className="btn btn-primary print:hidden" onClick={()=>window.print()}>Print results or save PDF</button> <button className="btn btn-quiet print:hidden" onClick={()=>save([])}>Clear files</button></>}
    </div>
  </Page>
}
