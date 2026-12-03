const assert=require('node:assert/strict'),P=require('../engine.js');
const c=(r,s=0)=>({r,s,id:`${r}-${s}`}), h=(a)=>a.map(([r,s])=>c(r,s));
function result(a,m='j85',bet=5){return P.evaluate(h(a),m,bet)?.id||null}
assert.equal(result([[10,0],[11,0],[12,0],[13,0],[14,0]]),'royal');assert.deepEqual(P.modes.j85.rows[0].pay,[250,500,750,1000,4000]);
assert.equal(result([[14,0],[2,1],[3,2],[4,3],[5,0]]),'straight');assert.equal(result([[10,0],[10,1],[3,2],[6,3],[8,0]]),null);assert.equal(result([[11,0],[11,1],[3,2],[6,3],[8,0]]),'high');
assert.equal(result([[2,0],[2,1],[2,2],[2,3],[14,0]],'bonus'),'deuceAce');assert.equal(result([[2,0],[2,1],[2,2],[2,3],[13,0]],'bonus'),'deuces');
assert.equal(result([[2,0],[2,1],[2,2],[2,3],[0,4]],'joker'),'fiveWild');assert.equal(result([[2,0],[10,1],[11,1],[12,1],[13,1]],'joker'),'wildRoyal');assert.equal(result([[3,0],[4,1],[6,2],[8,3],[10,0]],'joker'),null);assert.equal(result([[3,0],[4,1],[6,2],[8,3],[10,0]],'bonus'),null);
let seed=1;const rng=()=>((seed=seed*1664525+1013904223>>>0)/2**32);for(const mode of ['j85','joker']){const base=P.deal(mode,rng), none=P.draw(base,[false,false,false,false,false],100,mode,rng), all=P.draw(base,[true,true,true,true,true],2,mode,rng);assert.ok(none.every(hand=>new Set(hand.map(c=>c.id)).size===5&&hand.every(c=>!base.some(b=>b.id===c.id))));assert.deepEqual(all[0],base);assert.notDeepEqual(none[0],none[1]);}
const row=id=>P.modes.j85.rows.find(r=>r.id===id).pay[4];assert.equal(row('flush')+11*row('two')+15*row('high')+row('trips'),225);console.log('engine tests passed');
