(()=>{const $=id=>document.getElementById(id),P=Poker,K='hundred-play-redux-v1';let x;try{x=JSON.parse(localStorage.getItem(K)||'{}')}catch{x={}}let s=Object.assign({balance:10000,mode:'j85',hands:100,bet:5,phase:'ready',base:[],holds:[false,false,false,false,false],results:[],muted:false,volume:35,quick:false},x),filter=null,audio;const save=()=>{try{localStorage.setItem(K,JSON.stringify(s))}catch{}};let reveal=null, revealTimer=null;let sounding = [];
let paperGrain, hitIndex = 0;
const hitNotes = [72, 76, 79, 76, 74, 79, 81, 79];

function sound(kind) {
  if (s.muted) return;
  const volume = Math.max(0, Math.min(1, Number(s.volume) / 100));
  const award = ['tick', 'spotlight', 'small', 'strong', 'rare'].includes(kind);
  try {
    // Only the direct deal, draw and hold gestures can unlock the cabinet.
    if (!audio && !award) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (!audio) return;
    if (!award && audio.state === 'suspended') audio.resume().catch(() => {});
    for (const source of sounding) {
      try { source.stop(); } catch {}
    }
    sounding = [];
    if (!volume) return;
    const now = audio.currentTime;
    function voice(source, filter, offset, length, level, attack) {
      const start = now + offset;
      const envelope = audio.createGain();
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(volume * level, start + attack);
      envelope.gain.exponentialRampToValueAtTime(volume * level * .001, start + length);
      envelope.gain.linearRampToValueAtTime(0, start + length + .004);
      source.connect(filter || envelope);
      if (filter) filter.connect(envelope);
      envelope.connect(audio.destination);
      source.onended = () => {
        source.disconnect();
        if (filter) filter.disconnect();
        envelope.disconnect();
        sounding = sounding.filter(active => active !== source);
      };
      source.start(start);
      source.stop(start + length + .006);
      sounding.push(source);
    }
    function scrape(offset, length, from, to, level, speed) {
      if (!paperGrain) {
        paperGrain = audio.createBuffer(1, audio.sampleRate * .5, audio.sampleRate);
        const samples = paperGrain.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      const source = audio.createBufferSource();
      source.buffer = paperGrain;
      source.playbackRate.value = speed;
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = .85;
      filter.frequency.setValueAtTime(from, now + offset);
      filter.frequency.exponentialRampToValueAtTime(to, now + offset + length);
      voice(source, filter, offset, length, level, .004);
    }
    function tone(offset, length, from, to, level, type = 'sine') {
      const source = audio.createOscillator();
      source.type = type;
      source.frequency.setValueAtTime(from, now + offset);
      source.frequency.exponentialRampToValueAtTime(to, now + offset + length);
      voice(source, null, offset, length, level, .004);
    }
    function chime(note, offset, length, level) {
      const hz = 440 * 2 ** ((note - 69) / 12);
      tone(offset, length, hz, hz, level);
      tone(offset, length * .50, hz * 2.01, hz * 2, level * .24);
    }
    if (kind === 'deal' || kind === 'draw') {
      hitIndex = 0;
      const sweep = kind === 'draw';
      const count = sweep ? 3 : 5;
      for (let i = 0; i < count; i++) {
        const offset = i * (sweep ? .036 : .045);
        scrape(offset, sweep ? .085 : .045, sweep ? 1350 : 3200,
          sweep ? 3900 : 1450, .27, .88 + i * .083);
        tone(offset + .014, .039, 245 - i * 7, 95, .068, 'triangle');
      }
    } else if (kind === 'hold') {
      tone(0, .065, 155, 76, .23, 'triangle');
      scrape(.002, .022, 1900, 560, .22, 1.3);
    } else if (kind === 'tick') {
      chime(hitNotes[hitIndex++ % hitNotes.length], 0, .085, .10);
    } else if (kind === 'spotlight') {
      chime(60, 0, .65, .13);
      [67, 72, 76, 79, 84].forEach((note, i) => chime(note, .11 * i, i === 4 ? .85 : .25, .12));
    } else if (award) {
      const notes = kind === 'rare' ? [67, 72, 76, 79, 84] :
        kind === 'strong' ? [67, 72, 76, 79] : [76, 72];
      notes.forEach((note, i) => {
        chime(note, .069 * i, i === notes.length - 1 ? .22 : .092, .13);
      });
    }
  } catch { /* A browser without audio can still play every hand. */ }
}

const suits=['♠','♥','♦','♣','★'];
const ranks={11:'J',12:'Q',13:'K',14:'A',0:'★'};
const suitPaths=[
  'M0 -10C-2 -6 -9 -2 -9 3C-9 8 -3 9 -1 5Q-1 9 -4 11H4Q1 9 1 5C3 9 9 8 9 3C9 -2 2 -6 0 -10Z',
  'M0 9C-3 6 -10 1 -10 -4C-10 -10 -3 -11 0 -6C3 -11 10 -10 10 -4C10 1 3 6 0 9Z',
  'M0 -11Q4 -4 8 0Q4 4 0 11Q-4 4 -8 0Q-4 -4 0 -11Z',
  'M0 -10C-5 -10 -7 -5 -3 -1C-10 -5 -13 5 -7 7Q-3 9 -1 5Q-1 8 -4 11H4Q1 8 1 5Q3 9 7 7C13 5 10 -5 3 -1C7 -5 5 -10 0 -10Z',
  'M0 -10L3 -3L10 -3L5 2L7 10L0 6L-7 10L-5 2L-10 -3L-3 -3Z'
];
function pip(suit,x,y,scale=1,inverted=false){
  return `<path transform="translate(${x} ${y}) rotate(${inverted?180:0}) scale(${scale})" d="${suitPaths[suit]}"/>`;
}
// The square plate sits between two letterpress index bands on a portrait card.
function numberField(c) {
  const count = c.r;
  const pairedRows = count <= 3 ? [] : count <= 5 ? [47,93] : count <= 8 ? [47,70,93] : [47,62,78,93];
  const points = pairedRows.flatMap(y => [[41,y],[59,y]]);
  if (count <= 3) points.push([50,49],[50,91]);
  if ([3,5,9].includes(count)) points.push([50,70]);
  if ([7,8,10].includes(count)) points.push([50,56]);
  if ([8,10].includes(count)) points.push([50,84]);
  const pips = points.map(([x,y]) => pip(c.s,x,y,.58,y > 70)).join('');
  return `<ellipse cx="50" cy="70" rx="24" ry="38" fill="#fbf2df" stroke="#665032"/>
    <ellipse cx="50" cy="70" rx="22.6" ry="36.6" fill="none" stroke="#b7975c" stroke-width=".55"/>${pips}`;
}

function vector(c) {
  const numbered = c.r >= 2 && c.r <= 10;
  const count = numbered ? c.r : 1;
  const spacing = 5;
  const start = 92 - (count - 1) * spacing;
  const marks = Array.from({length:count}, (_, i) =>
    pip(c.s, start + i * spacing, 9, numbered ? .2 : .34)
  ).join('');
  const band = `<path fill="none" stroke="#987b48" stroke-width=".55" d="M32 13H96 M39 15H96"/>${marks}`;
  return `<svg class="deck-engraving" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true" fill="currentColor">
    <rect x="2" y="2" width="96" height="136" rx="2" stroke="#b69b6a" stroke-width=".55" fill="none"/>
    ${numbered ? numberField(c) : ''}${band}<g transform="rotate(180 50 70)">${band}</g>
  </svg>`;
}
function face(c,mini=false){
  if(!c){
    if(mini)return '<span class="cardback">✦</span>';
    return '<span class="cardback illustrated-back" aria-hidden="true"></span>';
  }
  const color = c.s === 1 || c.s === 2 ? 'red' : '';
  const rank = c.r === 0 ? 'J' : ranks[c.r] || c.r;
  if (mini) {
    return `<span class="face mini ${color}${rank === 10 ? ' two-digit' : ''}"><b>${rank}</b><i>${suits[c.s]}</i></span>`;
  }
  const index = `${c.r === 0 ? 'Joker' : rank}<small>${suits[c.s]}</small>`;
  const row = c.r >= 11 && c.r <= 13 ? c.r - 11 : 3;
  const placement = `--plate-x:${Math.min(c.s,3)*100/3}%;--plate-y:${row*100/3}%`;
  return `<span class="face art-card ${color} ${c.s===4?'jester':''}" style="${placement}"><b>${index}</b>${vector(c)}<b aria-hidden="true" style="top:auto;left:auto;bottom:3%;right:7%;transform:rotate(180deg)">${index}</b></span>`;
}
function animate(kind){if(s.quick||matchMedia('(prefers-reduced-motion: reduce)').matches)return;let el=$('cards');el.classList.remove('dealing','drawing');void el.offsetWidth;el.classList.add(kind==='deal'?'dealing':'drawing');setTimeout(()=>el.classList.remove('dealing','drawing'),450)}function render(){let locked=s.phase==='hold'||!!reveal;for(let id of ['mode','hands','bet','volume'])$(id).value=s[id];$('quick').checked=s.quick;$('mute').setAttribute('aria-label',s.muted?'Enable sound':'Mute sound');$('mute').textContent=s.muted?'♪ SOUND OFF':'♪ SOUND ON';for(let id of ['mode','hands','bet','reset'])$(id).disabled=locked;$('balance').textContent=(reveal?s.balance-s.lastWin+[...reveal.visible].reduce((n,i)=>n+s.results[i].pay,0):s.balance).toLocaleString();$('stake').textContent=(s.hands*s.bet).toLocaleString();$('win').textContent=(reveal?[...reveal.visible].reduce((n,i)=>n+s.results[i].pay,0):(s.lastWin||0)).toLocaleString();$('handcount').textContent=s.hands;$('phase').textContent=reveal?'COUNTING WINNERS':locked?'SELECT CARDS TO HOLD':s.results.length?'ROUND COMPLETE':'READY TO PLAY';$('action').innerHTML=(reveal?'FAST':locked?'DRAW':'DEAL')+' <span>SPACE</span>';$('action').disabled=(!locked&&s.balance<s.hands*s.bet);$('instruction').textContent=reveal?'Counting winners · SPACE for fast count':locked?'Choose any cards to hold, then draw.':s.balance<s.hands*s.bet?'Not enough credits. Lower the bet or reset.':'Choose your game, then deal.';displayCards();let counts={};s.results.forEach((x,i)=>{if(x.id&&(!reveal||reveal.visible.has(i)))counts[x.id]=(counts[x.id]||0)+1});$('paytable').innerHTML=P.modes[s.mode].rows.map(r=>`<button class="payrow ${counts[r.id]&&spotlightCategories.has(r.id)?'spotlight':''} ${counts[r.id]?'paying':''} ${filter===r.id?'selected':''}" data-filter="${r.id}" aria-pressed="${filter===r.id}"><span>${r.name}</span><b>${r.pay[s.bet-1].toLocaleString()}</b><strong>${counts[r.id]||0}</strong><strong>${counts[r.id]?(counts[r.id]*r.pay[s.bet-1]).toLocaleString():'0'}</strong></button>`).join('');$('grid').innerHTML=Array.from({length:s.hands},(_,i)=>{let x=s.results[i],cards=x?.cards||s.base,shown=!reveal||!x?.id||reveal.visible.has(i);if(!shown)x={...x,id:null,name:'Awaiting count'};return `<button class="hand ${spotlightCategories.has(x?.id)?'spotlight':''} ${reveal?.current===i?'counted':''} ${x?.id?'winner':''} ${filter&&x?.id===filter?'match':''} ${filter&&x?.id!==filter?'dim':''}" data-hand="${i}" data-award="${x?.id || ''}" aria-label="Hand ${i+1}${x?', '+x.name:locked?', waiting for draw':', not dealt'}"><span class="handnum">${String(i+1).padStart(2,'0')}${winMark(x?.id)}</span><span class="mini-cards">${Array.from({length:5},(_,j)=>face(cards[j],true)).join('')}</span></button>`}).join('')}
function syncHeldPositions() {
  const grid = $('grid');
  grid.dataset.size = s.hands;
  if (s.hands <= 25) {
    grid.style.setProperty('--hand-columns', Math.min(s.hands, 5));
    grid.style.setProperty('--hand-rows', Math.ceil(s.hands / 5));
  }
  for (let index = 0; index < 5; index++) {
    grid.classList.toggle('hold-' + (index + 1), s.phase === 'hold' && s.holds[index]);
  }
}

let lastCardMarkup = '';

function displayCards() {
  HoldTip.update(s);
  syncHeldPositions();
  const result = s.results[0];
  const canHold = s.phase === 'hold';
  const stage = reveal ? 'counting' : canHold ? 'hold' : result ? 'complete' : 'ready';
  document.querySelector('.console').dataset.stage = stage;
  document.querySelector('.meter.win span').textContent = reveal ? 'Counting win' : canHold ? 'Round win' : 'Last win';
  const hint = document.querySelector('.console-head .hint');
  if (result) {
    hint.textContent = `Hand 1 · ${result.name}${result.pay ? ' · +' + result.pay.toLocaleString() : ''}`;
  } else {
    hint.textContent = canHold ? 'Tap cards to hold · keys 1–5' : reveal ? 'Counting winning hands' : 'Deal five cards';
  }
  document.querySelector('.console').classList.toggle('featured-award', spotlightCategories.has(result?.id));
  const cards = result?.cards || s.base;
  const markup = Array.from({length:5}, (_,i) => {
    const card = cards[i];
    const held = canHold && s.holds[i];
    const name = !card ? 'empty' : card.r === 0 ? 'Joker' : (ranks[card.r] || card.r) + ' of ' + ['spades','hearts','diamonds','clubs'][card.s];
    return `<button data-kept="${!!s.holds[i]}" class="card-button ${held ? 'held' : ''}" data-card="${i}" ${canHold ? '' : 'disabled'} aria-label="Card ${i+1}: ${name}${held ? ', held' : ''}" aria-pressed="${!!held}">${face(card)}<span>${held ? 'HELD' : canHold ? 'HOLD' : ' '}</span></button>`;
  }).join('');
  if (markup !== lastCardMarkup) {
    $('cards').innerHTML = markup;
    lastCardMarkup = markup;
  }
}

// Use the awarded category: in wild modes a flush can pay exactly as much as quads.
const spotlightCategories = new Set([
  'quad', 'sf', 'royal', 'wildRoyal', 'deuces', 'deuceAce',
  'five', 'fiveA', 'fiveLow', 'fiveHigh', 'fiveWild'
]);
function winMark(id) {
  if (id === 'full') return '⌂';
  return spotlightCategories.has(id) ? '★' : id ? '✓' : '';
}

// Space rolls ordinary awards into the meters together, up to the next featured hand.
function fastCount() {
  if (reveal.fast) return;
  reveal.fast = true;
  if (spotlightCategories.has(s.results[reveal.current]?.id)) return;
  clearTimeout(revealTimer);
  countNextWinner();
}

function finishReveal() {
  if (!reveal) return;
  clearTimeout(revealTimer);
  const boardHint = document.querySelector('.board .section-head .hint');
  boardHint.textContent = 'Tap a hand to inspect';
  boardHint.classList.remove('featured-call');
  reveal = null;
  const highest = Math.max(...s.results.map(hand => hand.pay)) / s.bet;
  sound(highest >= 250 ? 'rare' : highest >= 10 ? 'strong' : 'small');
  $('message').textContent = `Round complete · ${s.lastWin.toLocaleString()} credits won.`;
  render();
}

function countNextWinner() {
  if (reveal.fast) {
    while (reveal.visible.size < reveal.winners.length) {
      const index = reveal.winners[reveal.visible.size];
      const hit = s.results[index];
      if (spotlightCategories.has(hit.id)) break;
      reveal.visible.add(index);
      reveal.awarded += hit.pay;
    }
    if (reveal.visible.size < reveal.winners.length) render();
  }
  if (reveal.visible.size === reveal.winners.length) {
    finishReveal();
    return;
  }
  const previous = $('grid').children[reveal.current];
  previous?.classList.remove('counted');
  const index = reveal.winners[reveal.visible.size];
  const hit = s.results[index];
  reveal.current = index;
  reveal.visible.add(index);
  reveal.awarded += hit.pay;
  const hand = $('grid').children[index];
  const featured = spotlightCategories.has(hit.id);
  hand.dataset.award = hit.id;
  hand.classList.add('counted', 'winner');
  hand.classList.toggle('spotlight', featured);
  hand.classList.toggle('match', filter === hit.id);
  hand.classList.toggle('dim', !!filter && filter !== hit.id);
  hand.setAttribute('aria-label', `Hand ${index + 1}, ${hit.name}`);
  hand.querySelector('.handnum').textContent = String(index + 1).padStart(2,'0') + winMark(hit.id);
  const row = $('paytable').querySelector(`[data-filter="${hit.id}"]`);
  const [hits, credits] = row.querySelectorAll('strong');
  const count = Number(hits.textContent) + 1;
  hits.textContent = count;
  credits.textContent = (count * hit.pay).toLocaleString();
  row.classList.add('paying');
  row.classList.toggle('spotlight', featured);
  $('win').textContent = reveal.awarded.toLocaleString();
  $('balance').textContent = (s.balance - s.lastWin + reveal.awarded).toLocaleString();
  $('message').textContent = `Hand ${index + 1} · ${hit.name} · +${hit.pay} credits`;
  const boardHint = document.querySelector('.board .section-head .hint');
  boardHint.textContent = `Hand ${index + 1} · ${hit.name} · +${hit.pay}`;
  boardHint.classList.toggle('featured-call', featured);
  sound(featured ? 'spotlight' : 'tick');
  revealTimer = setTimeout(countNextWinner, featured ? 2000 : 105);
}

function startReveal() {
  const winners = s.results.flatMap((hand,index) => hand.pay ? [index] : []);
  if (!winners.length) return;
  reveal = {winners, visible:new Set(), awarded:0};
  $('message').textContent = 'Counting winning hands · Space for fast count.';
  render();
  revealTimer = setTimeout(countNextWinner, 190);
}
let lastAction=0;function act(){if(reveal){fastCount();return}let now=Date.now();if(now-lastAction<400)return;lastAction=now;if(s.phase==='hold'){sound('draw');s.results=P.draw(s.base,s.holds,s.hands,s.mode).map(cards=>{let r=P.evaluate(cards,s.mode,s.bet);return{cards,id:r?.id||null,name:r?.name||'No win',pay:r?.pay[s.bet-1]||0}});s.lastWin=s.results.reduce((n,x)=>n+x.pay,0);s.balance+=s.lastWin;s.phase='ready';save();filter=null;$('message').textContent=s.lastWin?`Round complete · ${s.lastWin.toLocaleString()} credits won.`:'Round complete · no winning hands this time.';startReveal();if(!reveal)render();animate('draw');return}let stake=s.hands*s.bet;if(s.balance<stake)return;s.balance-=stake;s.base=P.deal(s.mode);s.holds=[false,false,false,false,false];s.results=[];s.lastWin=0;s.phase='hold';filter=null;save();sound('deal');$('message').textContent='Select cards to hold, then draw.';render();animate('deal')}
$('action').onclick=act;$('cards').onclick=e=>{let b=e.target.closest('[data-card]');if(!b||s.phase!=='hold')return;let i=+b.dataset.card;s.holds[i]=!s.holds[i];save();sound('hold');displayCards();$('cards').children[i].focus({preventScroll:true})};$('grid').onclick=e=>{let b=e.target.closest('[data-hand]');if(!b)return;let i=+b.dataset.hand,x=s.results[i];$('inspectTitle').textContent=`HAND ${i+1}`;$('inspectCards').innerHTML=(x?.cards||s.base).map(c=>face(c)).join('')||'<p>Deal to see cards here.</p>';$('inspectResult').textContent=x?`${x.name} · ${x.pay.toLocaleString()} credits`:s.phase==='hold'?'Waiting for draw':'No cards dealt yet.';$('inspect').showModal()};$('paytable').onclick=e=>{let b=e.target.closest('[data-filter]');if(b){filter=filter===b.dataset.filter?null:b.dataset.filter;render()}};for(let id of ['mode','hands','bet','volume','quick'])$(id).onchange=()=>{s[id]=id==='quick'?$(id).checked:id==='mode'?$(id).value:+$(id).value;if(['mode','hands','bet'].includes(id)){$('message').textContent=s.balance<s.hands*s.bet?'Insufficient credits for this bet.':'Deal to begin.';s.results=[];s.lastWin=0;s.base=[];s.holds=[false,false,false,false,false]}filter=null;save();render()};$('mute').onclick=()=>{s.muted=!s.muted;save();if(s.muted){for(const source of sounding){try{source.stop()}catch{}}sounding=[]}else sound('hold');render()};$('reset').onclick=()=>$('resetDialog').showModal();$('confirmReset').onclick=()=>{s.balance=+$('preset').value;s.phase='ready';s.base=[];s.results=[];s.lastWin=0;s.holds=[false,false,false,false,false];save();$('message').textContent='Fresh credits are ready.';render()};$('rules').onclick=()=>$('rulesDialog').showModal();document.addEventListener('keydown',e=>{if(e.repeat||document.querySelector('dialog[open]'))return;if(reveal&&e.code==='Space'){e.preventDefault();fastCount();return}if(e.target.matches('input,select')||(e.code==='Space'&&e.target.closest('button:not([data-card]):not(#action)')))return;if(e.code==='Space'){e.preventDefault();act()}if(/^[1-5]$/.test(e.key)&&s.phase==='hold')document.querySelector(`[data-card="${+e.key-1}"]`).click()});if(s.phase==='hold')$('message').textContent='Select cards to hold, then draw.';else if(s.results.length)$('message').textContent=`Round complete · ${s.lastWin.toLocaleString()} credits won.`;else $('message').textContent='Ready when you are. Deal to begin.';render()})();
