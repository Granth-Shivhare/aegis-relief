import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Page } from '../components/ui.jsx';

import { reconcile } from '../../server/logic.js';

const cases = [
  [10,8,7],[20,20,20],[12,12,11],[30,28,28],[25,25,25],
  [18,18,18],[15,12,14],[50,49,50],[40,40,40],[24,19,19],
];

export default function Practice() {
  const [start,setStart] = useState(null);
  const [results,setResults] = useState([]);
  const [first,setFirst] = useState('messages');
  const [units,setUnits] = useState('');
  const index=results.length;
  const messages=(index<10)===(first==='messages');
  const mode=messages?'Messages':'Assisted';
  const round=index%10;
  const [total,driver,camp]=cases[round].map(n=>index<10?n:n+3);

  function submit(e) {
    e.preventDefault();
    const balance=reconcile(total,driver,camp);
    const seconds=Number(((performance.now()-start)/1000).toFixed(1));
    const entry={mode,caseNumber:index+1,total,driver,camp,entered:+units,correct:+units===balance.agreed,
      falseClosure:+units===total && balance.agreed!==total,seconds};
    setResults([...results,entry]);
    setUnits('');
    setStart(round===9?null:performance.now());
  }
  function download() {
    const text=[Object.keys(results[0]), ...results.map(Object.values)].map(row=>row.join(',')).join('\n');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.download='relief-review-practice.csv';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  return <Page title="Timed delivery review" intro="Optional practice with fictional cases. Results stay in this tab unless you download them.">
    <div className="max-w-2xl space-y-5">
      {index===20 ? <section className="card space-y-4">
        <h2>Your results</h2>
        {['Messages','Assisted'].map(name=>{
          const rows=results.filter(r=>r.mode===name).sort((a,b)=>a.seconds-b.seconds);
          return <div key={name}><h3>{name}</h3><p>{rows.filter(r=>r.correct).length}/10 correct · {rows.filter(r=>r.falseClosure).length} false closures · {((rows[4].seconds+rows[5].seconds)/2).toFixed(1)} s median</p></div>;
        })}
        <p>This compares two screen layouts in a practice task. It cannot establish field impact.</p>
        <button className="btn btn-primary" onClick={download}>Download anonymous CSV</button>
        <button className="btn btn-quiet" onClick={()=>setResults([])}>Start over</button>
      </section>: start==null ? <section className="card space-y-4">
        <h2>{index?'Second set':'Two sets of ten cases'}</h2>
        <p>Enter only the number of kits that both parties agree arrived. Use the lower of the two counts. Assume the other checks passed.</p>
        {!index && <label className="field">First set<select className="input" value={first} onChange={e=>setFirst(e.target.value)}><option value="messages">Messages first</option><option value="assisted">Assisted first</option></select></label>}
        <p>The timer runs from the start of each case until you submit. Alternate the starting layout between participants.</p>
        <button className="btn btn-primary" onClick={()=>setStart(performance.now())}>Start {mode.toLowerCase()} set</button>
      </section>:<form className="card space-y-4" onSubmit={submit}>
        <h2>{mode} · {round+1} of 10</h2>
        <div className={messages?'space-y-3':'grid grid-cols-3 gap-2 rounded-xl bg-tint p-3 text-center'}>
          <p>Warehouse sent <strong>{total}</strong> kits.</p>
          <p>Volunteer handed over <strong>{driver}</strong> kits.</p>
          <p>Camp received <strong>{camp}</strong> kits.</p>
        </div>
        <label className="field">Agreed quantity<input autoFocus required className="input" type="number" value={units} onChange={e=>setUnits(e.target.value)} min={0} max={total}/></label>
        <button className="btn btn-primary">Submit count</button>
      </form>}
      <Link className="btn btn-quiet" to="/operations">Return to exercises</Link>
    </div>
  </Page>;
}
