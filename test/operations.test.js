import {test} from 'node:test';
import assert from 'node:assert/strict';
import {plan, inventory, reviewRisk, suggestReport} from '../server/operations.js';

test('road closures and changing demand never spend reserved inventory',()=>{
  for(let stock=100;stock<=240;stock+=5) for(let extra=0;extra<=100;extra+=5) for(const blocked of [[],['1']]){
    const r={moves:[],camps:[{id:'0',stock,target:100,daily:30},{id:'1',stock:90,target:150+extra,daily:50},{id:'2',stock:100,target:120,daily:40}]};
    const proposal=plan(r,blocked);
    assert.equal(proposal.reduce((sum,m)=>sum+m.qty,0),Math.min(stock-100,blocked.length?20:80+extra));
    r.moves=proposal.map(m=>({...m,status:'reserved'}));
    assert.equal(plan(r,blocked).length,0);
    assert.ok(inventory(r)[0].available>=100);
  }
});

test('volunteer review has reason weights and no automatic accusation',()=>{
  const risk=reviewRisk({problems:['No photo','Volunteer and camp counts differ','GPS is 580 m from the drop point']});
  assert.equal(risk.score,55);
  assert.equal(risk.factors.length,3);
  assert.equal(reviewRisk(null).score,0);
});

test('Hindi and English report hints avoid guessing between multiple supplies',()=>{
  assert.deepEqual(suggestReport('पचास लोग हैं, पानी चाहिए'),{category:'water',people:50});
  assert.deepEqual(suggestReport('५० लोग दवाई'),{category:'medicine',people:50});
  assert.deepEqual(suggestReport('Food and water for 20 people'),{people:20});
  assert.deepEqual(suggestReport('need medicine for 14 villagers'),{category:'medicine',people:14});
});
