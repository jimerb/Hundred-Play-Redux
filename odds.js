/* Exact draw odds. A rank multiset splits into at most two score classes:
   all nonwild cards share a suit, or they do not. */
(function installOdds(root, poker) {
  'use strict';
  const choose = Array.from({length: 6}, (_, n) => {
    const row = [1];
    for (let k = 1; k <= n; k++) row.push(row[k - 1] * (n - k + 1) / k);
    return row;
  });

  function calculator(base, mode, bet) {
    const table = poker.modes[mode];
    if (!table || !Number.isInteger(bet) || bet < 1 || bet > 5) throw new RangeError('Invalid paytable or credit count');
    const id = c => c.r + ':' + c.s;
    const excluded = new Set(base.map(id));
    const deck = poker.deck(table.joker);
    if (base.length !== 5 || excluded.size !== 5 || deck.filter(c => excluded.has(id(c))).length !== 5) {
      throw new RangeError('Five distinct cards from this deck are required');
    }
    const wild = r => table.wild && (r === 2 || r === 0);
    const available = Array.from({length: 15}, () => []);
    for (const c of deck) if (!excluded.has(id(c))) available[c.r].push(c.s);
    const ranks = available.map((_, r) => r).filter(r => available[r].length);
    const cache = new Map();

    function category(rankList, flush) {
      const sorted = rankList.slice().sort((a,b) => a-b);
      // Base-16 packing is collision-free for five ranks and one suit flag.
      const key = sorted.reduce((n,r) => n * 16 + r, flush ? 1 : 0);
      if (cache.has(key)) return cache.get(key);
      let fixed = 0;
      const hand = sorted.map(r => ({r, s: wild(r) || flush ? 0 : (fixed++ % 4)}));
      const row = poker.evaluate(hand, mode, bet);
      cache.set(key, row);
      return row;
    }

    return function calculate(mask) {
      if (!Number.isInteger(mask) || mask < 0 || mask > 31) throw new RangeError('Invalid hold mask');
      const held = base.filter((_, i) => mask & (1 << i));
      const hand = held.map(c => c.r);
      // Bits are the suit choices that could still realize a flush.
      const initialSuits = held.reduce((bits,c) => wild(c.r) ? bits : bits & (1 << c.s), 15);
      const counts = Object.fromEntries(table.rows.map(r => [r.id,0]));
      counts.loss = 0;
      let total = 0, payout = 0;

      function add(weight, flush) {
        if (!weight) return;
        const row = category(hand, flush);
        counts[row ? row.id : 'loss'] += weight;
        if (row) payout += weight * row.pay[bet - 1];
        total += weight;
      }
      function visit(start, need, weight, suitBits, wildWeight, hasFixed) {
        if (!need) {
          // All-wild holdings have one interpretation, independent of suit.
          let suited = weight;
          if (hasFixed) {
            let suitCount = 0;
            for (let bit = 1; bit <= 8; bit *= 2) if (suitBits & bit) suitCount++;
            suited = suitCount * wildWeight;
          }
          add(suited, true);
          add(weight - suited, false);
          return;
        }
        for (let i = start; i < ranks.length; i++) {
          const r = ranks[i], suits = available[r], isWild = wild(r);
          const bits = suits.reduce((n,s) => n | (1 << s), 0);
          const max = Math.min(suits.length, need);
          for (let k = 1; k <= max; k++) {
            hand.push(r);
            const ways = choose[suits.length][k];
            visit(i + 1, need - k, weight * ways,
              isWild ? suitBits : k === 1 ? suitBits & bits : 0,
              isWild ? wildWeight * ways : wildWeight, hasFixed || !isWild);
          }
          hand.length -= max;
        }
      }
      visit(0, 5 - held.length, 1, initialSuits, 1, held.some(c => !wild(c.r)));
      return {mask, total, counts, payout, expected:payout / total, winProbability:1 - counts.loss / total};
    };
  }

  function forHold(base, mode, bet, mask) {
    return calculator(base, mode, bet)(mask);
  }
  function analyze(base, mode, bet) {
    const calculate = calculator(base, mode, bet);
    const holds = Array.from({length:32}, (_,mask) => calculate(mask));
    // Compare the exact rational returns before rounding for display.
    const best = holds.reduce((a,b) => b.payout * a.total > a.payout * b.total ? b : a);
    return {holds, bestMask:best.mask};
  }
  const api = {analyze, forHold, installOdds};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ReduxOdds = api;
})(globalThis, typeof module !== 'undefined' && module.exports ? require('./engine.js') : globalThis.Poker);
