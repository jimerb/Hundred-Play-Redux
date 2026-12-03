/* Optional draw analysis. Keeps the current round and the live win meters intact. */
window.HoldTip = (() => {
  const el = id => document.getElementById(id);
  const button = el('tip');
  const dialog = el('tipDialog');
  const suits = ['♠', '♥', '♦', '♣'];
  const names = {11:'J', 12:'Q', 13:'K', 14:'A'};
  const credits = new Intl.NumberFormat(undefined, {maximumFractionDigits:2});
  let round, analysis, worker, objectURL, dealKey;

  function cardName(card) {
    return card.r === 0 ? 'Joker' : (names[card.r] || card.r) + suits[card.s];
  }

  function stopWorker() {
    if (worker) worker.terminate();
    if (objectURL) URL.revokeObjectURL(objectURL);
    worker = objectURL = null;
  }

  function update(state) {
    round = state;
    const active = state.phase === 'hold' && state.base.length === 5;
    const key = active ? [state.mode, state.bet, ...state.base.map(card => card.r + ':' + card.s)].join('/') : '';
    if (key !== dealKey) {
      stopWorker();
      analysis = null;
      dealKey = key;
    }
    button.disabled = !active;
    button.classList.toggle('illuminated', active && state.holds.some(Boolean));
  }

  function percent(probability) {
    if (probability > .999 && probability < 1) return '>99.9%';
    return new Intl.NumberFormat(undefined, {style:'percent',maximumSignificantDigits:3}).format(probability);
  }

  function showHold(id, mask) {
    const cards = el(id);
    cards.replaceChildren();
    round.base.forEach((card, i) => {
      if (!(mask & (1 << i))) return;
      const chip = document.createElement('span');
      chip.className = 'tip-card' + ([1, 2].includes(card.s) ? ' red' : '');
      chip.textContent = cardName(card);
      chip.setAttribute('aria-label', card.r === 0 ? 'Joker' :
        (names[card.r] || card.r) + ' of ' + ['spades','hearts','diamonds','clubs'][card.s]);
      cards.append(chip);
    });
    if (mask === 0) cards.textContent = 'Draw five';
  }

  function showAnalysis() {
    const mask = round.holds.reduce((bits, held, i) => held ? bits | (1 << i) : bits, 0);
    const current = analysis.holds[mask];
    const best = analysis.holds[analysis.bestMask];
    const count = round.hands;
    const rows = Poker.modes[round.mode].rows;
    const optimal = BigInt(current.payout)*BigInt(best.total) === BigInt(best.payout)*BigInt(current.total);
    const recommended = optimal ? current : best;
    showHold('yourHoldCards', current.mask);
    showHold('bestHoldCards', recommended.mask);
    el('yourHold').classList.toggle('highest', optimal);
    el('bestHold').classList.add('highest');
    for (const [prefix, hold] of [['tip', current], ['tipBest', recommended]]) {
      el(prefix + 'Chance').textContent = percent(hold.winProbability);
      el(prefix + 'EV').textContent = credits.format(hold.expected);
      el(prefix + 'Round').textContent = credits.format(hold.expected * count);
    }
    el('tipHitsHeader').textContent = 'Avg. hits / ' + count;
    const body = el('tipRows');
    body.replaceChildren();
    for (const category of [...rows, {id:'loss', name:'No win'}]) {
      const n = current.counts[category.id];
      const p = n / current.total;
      const tr = body.insertRow();
      tr.classList.toggle('impossible', n === 0);
      const heading = document.createElement('th');
      heading.scope = 'row';
      heading.textContent = category.name;
      tr.append(heading);
      tr.insertCell().textContent = percent(p);
      // log1p/expm1 retain precision for a rare category across many hands.
      const atLeastOne = -Math.expm1(count * Math.log1p(-p));
      tr.insertCell().textContent = p < 1 && atLeastOne >= 1 ? '>99.9%' : percent(atLeastOne || 0);
      tr.insertCell().textContent = n > 0 && p * count < .01 ? '<0.01' : credits.format(p * count);
    }
    el('tipStatus').textContent = optimal ? 'Your hold matches the best payout.' : '';
    el('tipResult').hidden = false;
  }

  function workerMain() {
    self.onmessage = ({data}) => self.postMessage(self.ReduxOdds.analyze(data.base, data.mode, data.bet));
  }

  function calculate() {
    const {base, mode, bet} = round;
    const key = dealKey;
    function fallback() {
      stopWorker();
      if (!dialog.open || key !== dealKey) return;
      // Some browsers restrict blob workers when opening a local HTML file.
      setTimeout(() => {
        if (!dialog.open || key !== dealKey || analysis) return;
        try {
          analysis = ReduxOdds.analyze(base, mode, bet);
          showAnalysis();
        } catch {
          el('tipStatus').textContent = 'The odds could not be calculated for this hand.';
        }
      }, 0);
    }
    try {
      const code = '(' + Poker.installPoker.toString() + ')(self);\n(' +
        ReduxOdds.installOdds.toString() + ')(self,self.Poker);\n(' + workerMain.toString() + ')();';
      objectURL = URL.createObjectURL(new Blob([code], {type:'text/javascript'}));
      worker = new Worker(objectURL);
      worker.onmessage = ({data}) => {
        if (key !== dealKey) return;
        stopWorker();
        analysis = data;
        if (dialog.open) showAnalysis();
      };
      worker.onerror = e => {e.preventDefault(); fallback();};
      worker.postMessage({base, mode, bet});
    } catch {
      fallback();
    }
  }

  button.onclick = () => {
    if (button.disabled) return;
    el('tipGame').textContent = Poker.modes[round.mode].name + ' · ' + round.bet + (round.bet === 1 ? ' credit per hand · ' : ' credits per hand · ') +
      round.hands + (round.hands === 1 ? ' hand' : ' hands');
    el('tipResult').hidden = true;
    el('tipStatus').textContent = 'Comparing all 32 ways to hold these cards…';
    dialog.showModal();
    dialog.scrollTop = 0;
    if (analysis) showAnalysis();
    else calculate();
  };
  function outsidePanel(event) {
    if (event.target !== dialog) return false;
    const bounds = dialog.getBoundingClientRect();
    return event.clientX < bounds.left || event.clientX >= bounds.right ||
      event.clientY < bounds.top || event.clientY >= bounds.bottom;
  }

  let startedOutside = false;
  dialog.addEventListener('pointerdown', event => { startedOutside = outsidePanel(event); });
  dialog.addEventListener('click', event => {
    if (startedOutside && outsidePanel(event)) dialog.close();
    startedOutside = false;
  });
  dialog.addEventListener('close', () => { if (!dialog.open) stopWorker(); });
  return {update};
})();
