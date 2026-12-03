const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 660 } });
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:4173/');
    await page.click('#action');
    // Restore a debited round with a known hand, then use the normal Draw control.
    await page.evaluate(() => {
      const key = 'hundred-play-redux-v1';
      const round = JSON.parse(localStorage.getItem(key));
      round.base = [0, 1, 2, 3].map(s => ({ r: 7, s })).concat({ r: 14, s: 0 });
      round.holds = Array(5).fill(true);
      localStorage.setItem(key, JSON.stringify(round));
    });
    await page.reload();
    await page.clock.install();
    await page.click('#action');
    const quads = page.locator('.payrow').filter({ hasText: 'Four of a kind' });
    await page.waitForFunction(() => document.querySelectorAll('.winner').length > 0);
    const gridAnchor = await page.locator('[data-hand="99"]').elementHandle();
    await page.waitForFunction(() => document.querySelectorAll('.winner').length >= 2);
    assert.ok(await gridAnchor.evaluate(element => element.isConnected), 'Counting preserved the other hands');
    assert.match(await page.textContent('.console-head .hint'), /Hand \d+ · Four of a kind · \+125/);
    const live = await quads.locator('strong').allTextContents();
    assert.ok(Number(live[0]) > 0 && Number(live[0]) < 100);
    assert.equal(Number(live[1].replaceAll(',', '')), Number(live[0]) * 125);
    await page.keyboard.press('Space');
    await page.clock.runFor(200000);
    assert.deepEqual(await quads.locator('strong').allTextContents(), ['100', '12,500']);
    assert.equal(await page.textContent('#balance'), '22,000');
    await quads.click();
    assert.equal(await page.locator('.hand.match').count(), 100);
    await page.click('[data-hand="99"]');
    assert.match(await page.textContent('#inspectResult'), /Four of a kind · 125/);
    await page.click('#inspect .close');
    await page.reload();
    assert.equal(await page.textContent('#balance'), '22,000');
    for (const mode of ['j85', 'j96', 'bonus', 'joker']) {
      await page.selectOption('#mode', mode);
      for (const [width, height] of [[1366,660],[768,1024],[360,740],[844,390],[667,375],[320,640],[568,320]]) {
        await page.setViewportSize({width,height});
        const hidden = await page.locator('.payrow,#action,.hand,.card-button').evaluateAll(elements =>
          elements.filter(e => {
            const b = e.getBoundingClientRect();
            return b.width < 1 || b.height < 1 || !e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
          }).map(e => e.textContent).slice(0,4)
        );
        assert.deepEqual(hidden, [], mode+' '+width+'x'+height);
      }
    }
    console.log('Live quads, credits, category filter, inspection and all four pay tables passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
