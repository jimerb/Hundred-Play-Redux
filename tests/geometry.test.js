const assert = require('node:assert/strict');
const path = require('node:path');
const { existsSync } = require('node:fs');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const sizes = [[1440, 900], [1366, 660], [768, 1024], [390, 844], [320, 568], [844, 390], [568, 320]];

async function rectangles(page) {
  return page.locator('#cards .card-button,#cards .face,#cards .cardback,#action').evaluateAll(nodes =>
    nodes.map(n => {
      const { x, y, width, height } = n.getBoundingClientRect();
      return [x, y, width, height];
    })
  );
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
  try {
    for (const [width, height] of sizes) {
      const page = await browser.newPage({viewport:{width,height}});
      const target = process.env.GAME_URL || 'http://redux.test/';
      if (!process.env.GAME_URL) {
        await page.route('http://redux.test/**', route => {
          const file = new URL(route.request().url()).pathname.slice(1) || 'index.html';
          const asset = path.join(root,file);
          return route.fulfill(existsSync(asset) ? {path:asset} : {status:404,body:''});
        });
      }
      await page.goto(target);
      const ready = await rectangles(page);
      assert.equal(ready.length,11);
      ready.forEach(([x,y,w,h]) => assert.ok(x >= 0 && y >= 0 && x+w <= width+1 && y+h <= height+1,
        width+'×'+height+' control outside viewport: '+[x,y,w,h]));
      const check = async stage => {
        const boxes = await rectangles(page);
        boxes.forEach((v,i) => v.forEach((n,k) => assert.ok(Math.abs(n-ready[i][k])<=1,
          width+'×'+height+' '+stage+' node '+i+' got '+v+' expected '+ready[i])));
      };
      await page.click('#action');
      await check('deal animation');
      await page.waitForTimeout(90);
      await check('deal mid-animation');
      await page.evaluate(() => {
        const key = 'hundred-play-redux-v1';
        const round = JSON.parse(localStorage.getItem(key));
        round.base = [10,11,12,13,14].map(r => ({r,s:1}));
        round.holds = Array(5).fill(true);
        localStorage.setItem(key,JSON.stringify(round));
      });
      await page.clock.install();
      await page.reload();
      await check('held');
      const mini = page.locator('.mini-cards .face.mini').first();
      if (await mini.isVisible()) {
        const rank = await mini.locator('b').boundingBox();
        const suit = await mini.locator('i').boundingBox();
        assert.ok(Math.abs(rank.y+rank.height/2-suit.y-suit.height/2)<1);
        assert.ok(suit.x >= rank.x + rank.width - 1);
        const slot = await mini.boundingBox();
        assert.ok(rank.x>=slot.x-1 && suit.x+suit.width<=slot.x+slot.width+1);
      }
      await page.click('#action');
      await check('draw animation');
      assert.equal(await page.textContent('#phase'),'COUNTING WINNERS');
      await check('count');
      await page.keyboard.press('Space');
      // Fast count preserves every featured award's two-second presentation.
      for (let hand = 0; hand < 100; hand++) {
        await page.clock.fastForward(2000);
      }
      assert.equal(await page.textContent('#phase'),'ROUND COMPLETE');
      assert.equal(await page.locator('.payrow[data-filter="royal"] strong').first().textContent(),'100');
      await check('settled');
      console.log(width+'×'+height+' stable across deal, hold, draw, count and settlement');
      await page.close();
    }
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exitCode=1;});
