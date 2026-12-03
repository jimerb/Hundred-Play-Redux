const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const sizes = [[1366,628],[1440,660],[1440,900],[768,1024],[390,844],[320,568],[844,390],[568,320]];
const sizesOnly = process.env.MEASURE_LAYOUT;
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {
    for (const [width,height] of sizes) {
      const page = await browser.newPage({viewport:{width,height}});
      await page.goto(process.env.GAME_URL || 'http://localhost:4173/');
      let reference;
      for (const mode of ['j85','j96','bonus','joker']) {
        await page.evaluate(() => localStorage.clear());
        await page.reload();
        await page.selectOption('#mode',mode);
        await page.click('#action');
        const m = await page.evaluate(() => {
          const rect = el => {
            const {x,y,width,height} = el.getBoundingClientRect();
            return [x,y,width,height];
          };
          const box = s => rect(document.querySelector(s));
          const rows = Array.from(document.querySelectorAll('.payrow'),rect);
          return {grid:box('#grid'),card:box('#cards .face'),mini:box('.mini-cards .face'),action:box('#action'),
            score:box('.scoreboard'),rows,
            clippedLabels:Array.from(document.querySelectorAll('.payrow')).filter(row =>
              Array.from(row.children).some(cell => cell.offsetHeight>row.offsetHeight || cell.scrollWidth>cell.clientWidth+1)
            ).map(row=>row.textContent),
            font:parseFloat(getComputedStyle(document.querySelector('.payrow')).fontSize),
            scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]};
        });
        if (sizesOnly) console.log(width,height,mode,'grid',m.grid.map(Math.round),'card',m.card.map(Math.round),'mini',m.mini.map(Math.round),'score',m.score.map(Math.round),'row',m.rows[0][3]);
        else {
          const reason = width+'×'+height+' '+mode;
          assert.deepEqual(m.scroll,[width,height],reason);
          assert.deepEqual(m.clippedLabels,[],reason+' payout label exceeds cell');
          assert.equal(await page.locator('#grid .hand').count(),100);
          if (m.mini[2]) assert.ok(m.mini[2]>=9 && m.mini[3]>=8,reason+' dealt mini cards are too small');
          await page.locator('[data-hand="99"]').click();
          assert.equal(await page.locator('#inspect .face').count(),5);
          await page.keyboard.press('Escape');
          for (const [x,y,w,h] of m.rows) {
            assert.ok(x>=m.score[0]-.5 && y>=m.score[1]-.5 && x+w<=m.score[0]+m.score[2]+.5 && y+h<=m.score[1]+m.score[3]+.5,reason+' payout exceeds panel');
            assert.ok(y+h<=height && x+w<=width && h>=10 && m.font>=10,reason+' payout clipped or too small');
          }
          if (reference) for (const key of ['grid','card','mini','action']) {
            m[key].forEach((n,i)=>assert.ok(Math.abs(n-reference[key][i])<=1,reason+' '+key+' '+m[key]+' vs '+reference[key]));
          }
        }
        reference ||= m;
      }
      await page.close();
      if (!sizesOnly) console.log(width+'×'+height+' matched Jacks across four modes');
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
