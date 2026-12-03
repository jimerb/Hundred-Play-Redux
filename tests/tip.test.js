const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.env.GAME_URL || 'http://127.0.0.1:4173/';

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH, args:['--no-sandbox']});
  try {
    for (const [mode, width, height, hands] of [
      ['j85', 1440, 900, 100], ['j96', 768, 1024, 25],
      ['bonus', 390, 844, 10], ['joker', 667, 375, 1]
    ]) {
      const page = await browser.newPage({viewport:{width,height}});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(url);
      assert.ok(await page.isDisabled('#tip'));
      await page.selectOption('#mode', mode);
      await page.selectOption('#hands', String(hands));
      await page.click('#action');
      await page.evaluate(() => {
        const key = 'hundred-play-redux-v1';
        const round = JSON.parse(localStorage.getItem(key));
        round.base = [10,11,12,13,14].map(r => ({r,s:1,id:r+'-1'}));
        round.holds = [true,true,true,true,false];
        localStorage.setItem(key, JSON.stringify(round));
      });
      await page.reload();
      const saved = await page.evaluate(() => localStorage.getItem('hundred-play-redux-v1'));
      assert.ok(await page.locator('#tip').evaluate(b => b.classList.contains('illuminated')));
      await page.click('#tip');
      await page.locator('#tipResult:visible').waitFor();
      assert.equal(await page.locator('#yourHoldCards .tip-card').count(),4);
      assert.equal(await page.textContent('#tipBestEV'), '4,000');
      assert.equal(await page.locator('#bestHoldCards .tip-card').count(),5);
      assert.equal(await page.textContent('#tipBestChance'), '100%');
      assert.notEqual(await page.textContent('#tipChance'), '100%');
      assert.equal(await page.textContent('#tipBestRound'), (4000*hands).toLocaleString('en-US'));
      assert.notEqual(await page.textContent('#tipBestRound'), await page.textContent('#tipRound'));
      for (const id of ['yourHold','bestHold']) {
        const stats = await page.locator('#'+id+' .hold-value').evaluateAll(nodes =>
          nodes.map(node => {const b=node.getBoundingClientRect();return [b.x,b.y,b.right]}));
        assert.equal(stats.length,3);
        assert.ok(stats[0][2]<=stats[1][0] && stats[1][2]<=stats[2][0]);
        assert.equal(stats[0][1],stats[2][1]);
      }
      assert.equal(await page.locator('.hold-option.highest').count(),1);
      assert.equal(await page.locator('#tipDialog .close').count(),0);
      const royal = page.locator('#tipRows tr').filter({has:page.getByRole('rowheader', {name:/^(Royal flush|Natural royal)$/})});
      assert.equal(await royal.locator('td').first().textContent(), '0%');
      assert.equal(await page.textContent('#tipHitsHeader'), 'Avg. hits / '+hands);
      assert.equal(await page.locator('#tipDialog').evaluate(d => d.scrollWidth <= d.clientWidth), true);
      await page.keyboard.press('Space');
      assert.equal(await page.evaluate(() => localStorage.getItem('hundred-play-redux-v1')), saved);
      await page.locator('#tipTitle').click();
      assert.equal(await page.locator('#tipDialog').isVisible(),true);
      await page.mouse.click(1,1);
      assert.equal(await page.locator('#tipDialog').isVisible(),false);
      assert.equal(await page.evaluate(() => localStorage.getItem('hundred-play-redux-v1')), saved);
      await page.click('[data-card="4"]');
      await page.click('#tip');
      await page.locator('#tipResult:visible').waitFor();
      assert.equal(await page.textContent('#tipEV'), '4,000');
      assert.equal(await page.textContent('#tipRound'), (4000*hands).toLocaleString('en-US'));
      assert.equal(await royal.locator('td').first().textContent(), '100%');
      assert.equal(await royal.locator('td').last().textContent(), String(hands));
      assert.equal(await page.locator('.hold-option.highest').count(),2);
      assert.equal(await page.textContent('#yourHoldCards'),await page.textContent('#bestHoldCards'));
      await page.keyboard.press('Escape');
      await page.click('#action');
      assert.ok(await page.isDisabled('#tip'));
      assert.deepEqual(errors, []);
      console.log(mode, width+'×'+height, 'passed');
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
