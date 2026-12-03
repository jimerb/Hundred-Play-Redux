'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const poker = require('../engine.js');
const odds = require('../odds.js');

const sample = [[2,1],[14,0],[3,0],[4,0],[5,0]];
function cards(tuples) { return tuples.map(([r,s]) => ({r,s})); }
function choose(n,k) {
  let ways = 1;
  for (let i=1;i<=k;i++) ways = ways*(n+1-i)/i;
  return ways;
}
function enumerate(base, mode, bet, mask) {
  const held = base.filter((c,i) => mask & (1<<i));
  const pool = poker.deck(poker.modes[mode].joker).filter(c => !base.some(b => b.r===c.r && b.s===c.s));
  const counts = Object.fromEntries(poker.modes[mode].rows.map(r=>[r.id,0]));
  counts.loss=0;
  let payout=0;
  function draw(start) {
    if (held.length===5) {
      const row=poker.evaluate(held,mode,bet);
      counts[row?row.id:'loss']++;
      payout+=row?row.pay[bet-1]:0;
      return;
    }
    for (let i=start;i<pool.length;i++) {
      held.push(pool[i]); draw(i+1); held.pop();
    }
  }
  draw(0);
  return {counts,payout};
}

for (const mode of Object.keys(poker.modes)) {
  test(mode+' counts every combination and matches physical draws',()=>{
    const base=cards(mode==='joker'?[[0,4],[2,0],[2,1],[2,3],[14,2]]:sample);
    const saved=JSON.stringify(base);
    const {holds,bestMask}=odds.analyze(base,mode,5);
    assert.equal(holds.length,32);
    for(const h of holds) {
      const held=base.filter((_,i)=>h.mask & (1<<i)).length;
      assert.equal(h.total,choose(mode==='joker'?48:47,5-held));
      assert.equal(Object.values(h.counts).reduce((a,b)=>a+b,0),h.total);
      assert.equal(h.payout,poker.modes[mode].rows.reduce((n,r)=>n+h.counts[r.id]*r.pay[4],0));
      assert.ok(holds[bestMask].expected>=h.expected);
    }
    for (const mask of [7,13,27,31]) {
      const direct=enumerate(base,mode,5,mask);
      assert.deepEqual(holds[mask].counts,direct.counts);
      assert.equal(holds[mask].payout,direct.payout);
    }
    assert.equal(JSON.stringify(base),saved);
  });
}
test('partition by held base cards reproduces published standard deck frequencies',()=>{
  const {holds}=odds.analyze(cards(sample),'j85',1);
  const counts={};
  for(const h of holds) for(const [k,n] of Object.entries(h.counts)) counts[k]=(counts[k]||0)+n;
  assert.deepEqual(counts,{royal:4,sf:36,quad:624,full:3744,flush:5108,straight:10200,
    trips:54912,two:123552,high:337920,loss:2062860});
});
test('four to a royal has one royal out and the five-credit column pays 4000',()=>{
  const b=cards([[10,2],[11,2],[12,2],[13,2],[3,1]]);
  const one=odds.forHold(b,'j85',1,15),five=odds.forHold(b,'j85',5,15);
  assert.equal(one.counts.royal,1);
  assert.equal(five.payout-5*one.payout,2750);
  assert.equal(odds.analyze(b,'j85',5).bestMask,15);
});
test('serialized installer is self-contained for an offline web worker',()=>{
  const scope=vm.createContext({Poker:poker});
  vm.runInContext('('+odds.installOdds.toString()+')(globalThis,Poker)',scope);
  assert.equal(scope.ReduxOdds.forHold(cards(sample),'j96',1,31).total,1);
});
