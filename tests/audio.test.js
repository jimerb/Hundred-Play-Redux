const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox']
  });
  try {
    const page = await browser.newPage();
    const app = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
    const code = app.slice(app.indexOf('let sounding'), app.indexOf('const suits'));
    const render = (kind, volume, muted = false, repeat = false) => page.evaluate(
      async ({ code, kind, volume, muted, repeat }) => {
        const audio = new OfflineAudioContext(1, 24000, 48000);
        const s = { volume, muted };
        const play = new Function('audio', 's', code + '\nreturn sound;')(audio, s);
        play(kind);
        if (repeat) play(kind);
        const buffer = await audio.startRendering();
        const samples = buffer.getChannelData(0);
        const peak = samples.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
        return { peak, energy: samples.reduce((a, v) => a + v * v, 0) };
      }, { code, kind, volume, muted, repeat });
    for (const kind of ['deal', 'hold', 'draw', 'tick', 'spotlight', 'small', 'strong', 'rare']) {
      const full = await render(kind, 100);
      const quiet = await render(kind, 1);
      assert.ok(full.peak > .015 && full.peak < 1, kind);
      assert.ok(quiet.peak > 0 && quiet.peak < full.peak * .03, kind);
      assert.equal((await render(kind, 100, true)).peak, 0);
      assert.equal((await render(kind, 0)).peak, 0);
    }
    const single = await render('rare', 100);
    const doubled = await render('rare', 100, false, true);
    assert.ok(Math.abs(single.energy - doubled.energy) < single.energy * 1e-6);
    console.log('Offline Chromium audio passed for eight cues, mute, volume and retrigger.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
