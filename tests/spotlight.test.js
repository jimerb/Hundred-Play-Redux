const {chromium} = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH, args:['--no-sandbox']});
  try {
    const p = await browser.newPage({viewport:{width:1280,height:835}});
    await p.goto(process.env.GAME_URL || 'http://localhost:4173/');
    await p.clock.install();
    await p.clock.pauseAt(new Date(Date.now() + 3000));
    await p.click('#action');
    const faceFilters = () => p.locator('#cards .face').evaluateAll(cards => cards.map(card => getComputedStyle(card).filter));
    assert.deepEqual(await faceFilters(), Array(5).fill('none'));
    const fullHouses = p.locator('.hand[data-award="full"]');
    const fullRow = p.locator('.payrow[data-filter="full"]');
    // Reproduce the posted distribution. Poker.evaluate assigns every real five-card hand.
    await p.evaluate(() => {
      const card = (r,s) => ({r,s,id:r+'-'+s});
      Poker.draw = () => Array.from({length:100}, (_,i) => {
        const quads = [46,67,72].includes(i);
        const full = i < 7;
        return [card(quads ? 13 : 5,3), card(13,0),card(13,1),card(13,2),card(full ? 5 : 7,0)];
      });
    });
    await p.clock.runFor(500);
    await p.click('#action');
    const lower = p.locator('#cards .card-button');
    const labels = await lower.evaluateAll(cards => cards.map(card => card.getAttribute('aria-label')));
    const originalCard = await lower.first().elementHandle();
    await p.clock.runFor(505);
    assert.equal(await p.locator('.winner').count(),4);
    assert.deepEqual(await faceFilters(), Array(5).fill('none'));
    assert.equal(await fullHouses.count(),4);
    assert.match(await fullHouses.first().locator('.handnum').textContent(),/⌂/);
    const rowMarker = () => fullRow.locator('span').evaluate(el => getComputedStyle(el,'::before').content);
    assert.match(await rowMarker(), /⌂/);
    await p.keyboard.press('Space');
    for (const index of [46,67,72]) {
      assert.equal(await p.locator('.counted').getAttribute('data-hand'), String(index));
      await p.keyboard.press('Space');
      assert.deepEqual(await lower.evaluateAll(cards => cards.map(card => card.getAttribute('aria-label'))),labels);
      assert.ok(await originalCard.evaluate(card => card.isConnected));
      await p.clock.runFor(1999);
      assert.equal(await p.locator('.counted').getAttribute('data-hand'), String(index));
      await p.clock.runFor(1);
    }
    assert.equal(await p.textContent('#phase'),'ROUND COMPLETE');
    assert.ok(await originalCard.evaluate(card => card.isConnected));
    assert.match(await p.textContent('.console-head .hint'), /Hand 1 · Full house/);
    assert.equal(await p.textContent('#win'),'2,005');
    assert.deepEqual(await faceFilters(), Array(5).fill('saturate(0.52) brightness(0.94)'));
    assert.equal(await fullHouses.count(),7);
    assert.match(await rowMarker(), /⌂/);
    await fullRow.click();
    assert.equal(await p.locator('.hand.match[data-award="full"]').count(),7);
    await fullRow.click();
    assert.equal(await p.locator('.hand.spotlight').count(),3);
    assert.equal(await p.locator('.payrow.spotlight').count(),1);
    await p.screenshot({path:process.env.SCREENSHOT_PATH || require('node:path').join(__dirname,'featured-wins.png')});
    await p.reload();
    assert.equal(await p.locator('.hand.spotlight').count(),3);
    assert.equal(await fullHouses.count(),7);
    assert.deepEqual(await faceFilters(), Array(5).fill('saturate(0.52) brightness(0.94)'));
    await p.click('#action');
    assert.deepEqual(await faceFilters(), Array(5).fill('none'));
    assert.equal(await fullHouses.count(),0);
    console.log('Screenshot distribution, three mandatory two-second stops, fast count, 2,005 credits and persistent markers passed.');
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1});
