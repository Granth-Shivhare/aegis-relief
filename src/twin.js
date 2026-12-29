// Deterministic, fictional district. One truck per volunteer and at most one visit per camp.
export const goods=['Food kits','Water packs','Medical kits'];
export const depots=[0,18,45];
export const bridges=[13,40];
const names='Asha Ravi Isha Kabir Neha Om Aman Diya Maya Dev Riya Arya Mira Rohan Zoya Arun Nita Raj'.split(' ');
export const label=i=>'C'+String(i+1).padStart(2,'0');
export function roads() {
  const edges=[];
  for(let i=0;i<54;i++){
    if(i%9<8 && (i%9!==4 || bridges.includes(i))) edges.push([i,i+1,4+i*7%9]);
    if(i<45) edges.push([i,i+9,5+i*5%7]);
  }
  return edges;
}
function shortest(start,edges){
  const dist=Array(54).fill(Infinity), paths=Array(54), done=new Set();
  dist[start]=0; paths[start]=[start];
  while(true){
    let u=-1;
    for(let i=0;i<54;i++) if(!done.has(i)&&dist[i]<(dist[u]??Infinity))u=i;
    if(u<0)break;
    done.add(u);
    for(const [a,b,w] of edges){
      const v=a===u?b:b===u?a:-1;
      if(v>=0 && dist[u]+w<dist[v]){
        dist[v]=dist[u]+w;paths[v]=[...paths[u],v];
      }
    }
  }
  return {dist,paths};
}

// Rectangular Hungarian assignment. Extra zero-cost columns let trucks stay idle.
function assign(cost){
  const n=cost.length,m=cost[0].length;
  const u=Array(n+1).fill(0),v=Array(m+1).fill(0),p=v.slice(),prev=v.slice();
  for(let i=1;i<=n;i++){
    p[0]=i;
    let j=0;
    const min=Array(m+1).fill(Infinity),used=new Set();
    do {
      used.add(j);
      const row=p[j];
      let delta=Infinity,next;
      for(let k=1;k<=m;k++)if(!used.has(k)){
        const d=cost[row-1][k-1]-u[row]-v[k];
        if(d<min[k]){min[k]=d;prev[k]=j;}
        if(min[k]<delta){delta=min[k];next=k;}
      }
      for(let k=0;k<=m;k++){
        if(used.has(k)){u[p[k]]+=delta;v[k]-=delta;}
        else min[k]-=delta;
      }
      j=next;
    }while(p[j]);
    do{const k=prev[j];p[j]=p[k];j=k;}while(j);
  }
  const result=[];
  p.forEach((row,j)=>{if(j&&row)result[row-1]=j-1;});
  return result;
}
export function simulate({closed=[],horizon=24,surge=0,sos=null,fleet=18,kind=0}={}){
  const edges=roads().filter(([a,b])=>b!==a+1||!closed.includes(a));
  const routes=depots.map(d=>shortest(d,edges));
  const camps=Array.from({length:54},(_,i)=>{
    const seed=i*17+kind*23;
    const history=[0,1,2].map(day=>12+(seed+day*(i%7+1))%36);
    const rate=(history[0]+2*history[1]+3*history[2])/6*(1+surge/100);
    const stock=3+(seed*13+7)%48;
    const short=Math.max(0,Math.ceil(rate*horizon/24)-stock);
    return {i,history,rate,stock,short,hours:24*stock/rate,isolated:routes.every(r=>!r.paths[i])};
  });
  const choices=names.slice(0,fleet).map((name,id)=>{
    const hub=id%3,r=routes[hub],capacity=20+10*(Math.floor(id/3)%3);
    return camps.map(c=>{
      if(c.isolated||(!c.short&&sos!==c.i))return null;
      const minutes=r.dist[c.i]+5,qty=Math.min(capacity,c.short);
      const score=(c.i===sos?1e6:0)+qty*(c.hours<12?200:100)-minutes;
      return {id,name,hub,capacity,minutes,qty,score,path:r.paths[c.i],camp:c.i};
    });
  });
  const used=new Set();
  const baseline=choices.map(row=>{
    const trip=row.find(t=>t&&!used.has(t.camp));
    if(trip)used.add(trip.camp);
    return trip;
  }).filter(Boolean);
  const indices=assign(choices.map(row=>[...row.map(t=>t?-t.score:1e8),...choices.map(()=>0)]));
  const trips=indices.map((j,i)=>choices[i][j]).filter(Boolean);
  const gap=camps.reduce((s,c)=>s+c.short,0);
  const stats=list=>({
    remaining:gap-list.reduce((s,t)=>s+t.qty,0),
    cost:list.reduce((s,t)=>s+t.minutes*10,0),
    covered:list.filter(t=>t.qty&&t.qty===camps[t.camp].short).length,
    urgent:list.filter(t=>t.qty&&camps[t.camp].hours<12).length,
  });
  return {camps,edges,trips,gap,before:stats(baseline),after:stats(trips)};
}

export function signals(entries){
  const seen=new Map(),alerts=[];
  for(const {index,type,data:d} of [...entries].reverse()){
    const flag=reason=>alerts.push({index,reason});
    function repeat(key,value,reason){
      if(seen.has(key)&&seen.get(key)!==value)flag(reason);
      else seen.set(key,value);
    }
    if(type==='DONATION'&&d.reference)repeat('d'+d.reference,index,'Donation reference appears twice');
    if(type==='DELIVERY_FLAGGED')flag('Delivery evidence needs review');
    if(type.startsWith('DELIVERY_')&&d.photoHash&&d.shipment)
      repeat('p'+d.photoHash,d.shipment,'Same photo on different shipments');
    if(type==='SHIPMENT_CREATED'&&d.need&&d.qty)
      repeat('s'+JSON.stringify([d.need,d.qty,d.cost]),index,'Repeated order for the same need, quantity and cost');
  }
  return alerts.reverse();
}
