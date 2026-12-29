import test from 'node:test';
import assert from 'node:assert/strict';
import {screen} from '../server/audit.js';
import {example,stats,parsePilot} from '../src/pilot.js';

test('spot checks, high frequency and repeat visits are independent signals',()=>{
  const prior=Array(5).fill({volunteer:'a',site:'X',at:0});
  assert.equal(screen(prior,'a','X',60000,false,false).length,2);
  assert.equal(screen(prior,'a','Y',3600001,false,false).length,0);
  assert.equal(screen(prior,'b','Y',60000,true,false).length,1);
});

test('the pilot importer checks the complete case set and recalculates outcomes',()=>{
  const csv=['mode,caseNumber,total,driver,camp,entered,correct,falseClosure,seconds,preference,ease,group'];
  for(let i=0;i<20;i++){
    const [t,a,b]=example(i);
    csv.push([i<10?'Messages':'Assisted',i+1,t,a,b,Math.min(a,b),true,false,i,'Skip',3,'Student'].join(','));
  }
  const text=csv.join('\n');
  assert.equal(stats(parsePilot(text),'Messages').median,4.5);
  assert.throws(()=>parsePilot(text.replace('true','false')));
  assert.throws(()=>parsePilot(csv.slice(1).join('\n')));
});
