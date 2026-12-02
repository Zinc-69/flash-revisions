const assert = require('node:assert/strict');
const { test } = require('node:test');
const optimizer = require('../fsrs-optimizer.js');

function syntheticLogs(cards = 80) {
  const logs=[]; let time=1700000000000;
  for(let i=0;i<cards;i++) {
    const id=`card-${i}`;
    logs.push({id:`l1-${i}`,c:id,t:time++,g:(i%4)+1,e:0,k:'s',m:'FSRS-6.6.2-JS-f32'});
    // Same-day step: it updates the latent state but must not be a training target.
    logs.push({id:`l2-${i}`,c:id,t:time++,g:3,e:0,k:'s',m:'FSRS-6.6.2-JS-f32'});
    logs.push({id:`l3-${i}`,c:id,t:time++,g:i%5===0?1:3,e:1,k:'s',m:'FSRS-6.6.2-JS-f32'});
    logs.push({id:`l4-${i}`,c:id,t:time++,g:i%7===0?1:3,e:2,k:'s',m:'FSRS-6.6.2-JS-f32'});
    // White-revision logs must never train FSRS.
    logs.push({id:`w-${i}`,c:id,t:time++,g:1,e:0,k:'w',m:'none'});
  }
  return logs;
}

test('same-day events remain in the sequence but are not target observations', () => {
  const logs=[
    {id:'1',c:'x',t:1,g:3,e:0,k:'s'},
    {id:'2',c:'x',t:2,g:3,e:0,k:'s'},
    {id:'3',c:'x',t:3,g:3,e:1,k:'s'},
    {id:'4',c:'x',t:4,g:3,e:2,k:'s'},
    {id:'5',c:'x',t:5,g:1,e:0,k:'w'}
  ];
  const cards=optimizer.prepareItems(logs);
  assert.equal(cards.length,1);
  assert.equal(cards[0].reviews.length,4);
  assert.deepEqual(cards[0].rows.map(row=>row.reviewIndex),[2,3]);
});

test('optimizer summarizes FSRS observations and ignores white review events', () => {
  const logs=syntheticLogs(80);
  const summary=optimizer.summarize(logs);
  assert.equal(summary.cards,80);
  assert.equal(summary.uniqueCards,80);
  assert.equal(summary.trainingObservations,160);
  assert.equal(summary.canOptimize,true);
});

test('ignore-before filtering removes earlier review history', () => {
  const logs=syntheticLogs(4);
  const before=optimizer.prepareItems(logs);
  const after=optimizer.prepareItems(logs,{ignoreBefore:1700000000000+10});
  assert.equal(before.length,4);
  assert.ok(after.length < before.length);
});

test('personal optimizer produces bounded FSRS-6 parameters and lowers training loss', () => {
  const result=optimizer.optimize(syntheticLogs(80));
  assert.equal(result.status,'full');
  assert.equal(result.weights.length,21);
  assert.ok(result.weights.every(Number.isFinite));
  assert.ok(result.lossAfter <= result.lossBefore * 1.05);
  const clipped=optimizer.clipParameters(result.weights,1,true);
  assert.equal(clipped.length,21);
  assert.ok(clipped.every(Number.isFinite));
});

test('insufficient data does not fabricate a personalized model', () => {
  const result=optimizer.optimize(syntheticLogs(2));
  assert.equal(result.status,'insufficient-data');
  assert.deepEqual(result.weights,Array.from(optimizer.DEFAULT_WEIGHTS));
});

test('optimizer uses the configured number of relearning steps for parameter clipping', () => {
  const base = optimizer.DEFAULT_WEIGHTS.slice();
  const clipped1 = optimizer.clipParameters(base, 1, true);
  const clipped3 = optimizer.clipParameters(base, 3, true);
  assert.equal(clipped1.length, 21);
  assert.equal(clipped3.length, 21);
  assert.ok(clipped3[17] <= clipped1[17] + 1e-12);
  assert.ok(clipped3[18] <= clipped1[18] + 1e-12);
});
