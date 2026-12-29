import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate,signals,depots} from '../src/twin.js';

test('default food drill and disruption are reproducible',()=>{
  const {before,after}=simulate();
  assert.deepEqual([before.remaining,after.remaining,after.cost-before.cost],[181,63,810]);
  assert.equal(simulate({closed:[13]}).after.cost,9550);
  assert.equal(simulate({closed:[13,40]}).after.remaining,197);
});
test('assignments respect roads, drivers, capacity and conservation across scenarios',()=>{
  for(const closed of [[],[13],[40],[13,40]])for(const kind of [0,1,2])for(const horizon of [12,24,48])for(const fleet of [6,12,18]){
    const {trips,edges,camps,after,gap}=simulate({closed,kind,horizon,fleet,surge:50});
    assert.ok(trips.length<=fleet);
    for(const key of ['id','camp'])assert.equal(new Set(trips.map(t=>t[key])).size,trips.length);
    assert.equal(after.remaining,gap-trips.reduce((s,t)=>s+t.qty,0));
    for(const t of trips){
      assert.ok(t.qty<=t.capacity&&t.qty<=camps[t.camp].short);
      assert.equal(t.path[0],depots[t.hub]);
      assert.equal(t.path.at(-1),t.camp);
      for(const [i,b] of t.path.entries())if(i){
        const a=t.path[i-1];
        assert.ok(edges.some(([u,v])=>u===Math.min(a,b)&&v===Math.max(a,b)));
      }
    }
  }
});
test('an SOS can request a visit even without a shortage, but cannot cross a closed route',()=>{
  assert.ok(simulate({sos:6,fleet:6}).trips.some(t=>t.camp===6));
  assert.equal(simulate({sos:6,closed:[13,40]}).camps[6].isolated,true);
  assert.ok(!simulate({sos:6,closed:[13,40]}).trips.some(t=>t.camp===6));
});
test('review signals separate repeated submissions from reuse across shipments',()=>{
  const data={reference:'A',need:'N',qty:1,cost:20,shipment:'S',photoHash:'sample'};
  const events=['DONATION','DONATION','SHIPMENT_CREATED','SHIPMENT_CREATED','DELIVERY_VERIFIED','DELIVERY_VERIFIED','DELIVERY_FLAGGED'].map((type,index)=>({index,type,data:{...data,shipment:index===6?'T':'S'}}));
  assert.deepEqual(signals(events.reverse()).map(a=>a.index),[6,6,3,1]);
});
