// Run against the local packaged Game Night harness with synthetic accounts.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.argv[2], captures = process.argv[3];
if (!url || !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url)) throw Error('Pass the local harness URL.');
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome', chromiumSandbox: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  page.setDefaultTimeout(8000);
  const rpc = async (method, ...args) => (await page.request.post(url + '/rpc', { data: { method, args } })).json();
  const pick = await rpc('join', 'maple owl');
  const ann = pick.members.find(m => m.name === 'Ann');
  const token = (await rpc('join', 'maple owl', { memberId: ann.id, pin: '1234' })).token;
  await page.goto(url);
  await page.evaluate(t => GNC.session.set(t), token);
  await page.reload();
  const button = name => page.getByRole('button', { name, exact: true });
  const back = () => button('← Lobby').click();
  const start = async (name, id, opponents) => {
    await button('Play ' + name + ' against the computer').click();
    if (opponents) await page.locator('input[name=pc-count][value="' + opponents + '"]').click();
    await button('Start playing').click();
    await page.locator('[data-game="' + id + '"]').waitFor();
  };
  const revision = n => page.waitForFunction(n => GNC.app.match.rev >= n, n);
  const look = async id => {
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const size = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(size <= width + 2, id + ' overflow ' + size + ' at ' + width);
      if (captures) await page.locator('.gn-board-host').screenshot({ path: path.join(captures, id + width + '.png') });
    }
    console.log(id, 'passed at 1280, 390 and 320px');
  };
  await start('Gin Rummy', 'ginrummy');
  await button('Pass').press('Enter');
  await revision(2);
  await page.locator('button[data-choice=stock]').waitFor({ timeout: 12000 });
  await page.locator('button[data-choice=stock]').click();
  await page.locator('button[data-choice].ce-card[aria-pressed]').first().click();
  await look('gin');
  await page.getByRole('button', { name: /^(Discard|Go gin)$/ }).click();
  await page.waitForFunction(() => GNC.app.match.view.last.type === 'discard');
  await back();
  await start('Go Fish', 'gofish', 3);
  await page.locator('select[aria-label="Ask which player"]').selectOption({ index: 2 });
  await look('fish');
  await page.locator('.ct-hand button').first().press('Enter');
  await revision(1);
  assert.equal(await page.evaluate(() => GNC.app.match.view.last.target === GNC.app.match.players[3].id), true);
  await back();
  await start('War', 'war');
  await button('Flip card').press('Enter');
  await revision(2);
  assert.equal(await page.evaluate(() => GNC.app.match.view.battles), 1);
  await look('war');
  await back();
  await start('Crazy Eights', 'eights');
  assert.equal(await page.locator('.ce-hand button').count(), 7);
  await back();
  // Use a controlled speech queue to observe timing and cancellation in headless Chrome.
  await page.addInitScript(() => {
    window.said = [];
    window.stops = 0;
    window.finishSpeech = () => {
      while (window.line) { const u = window.line; window.line = null; u.onend(); }
    };
    Object.defineProperty(window, 'speechSynthesis', { value: {
      speak(u) { window.said.push(u.text); window.line = u; },
      cancel() { window.stops++; window.line = null; },
    } });
  });
  await page.reload();
  await start('Mancala', 'mancala');
  const pit = n => page.getByRole('button', { name: new RegExp('Near pit ' + n + ',') });
  const novice = page.getByLabel('Novice mode'), voice = page.getByLabel('Read aloud');
  await pit(3).press('Enter');
  await revision(1);
  await novice.check();
  assert.match(await page.locator('.mc-notes').innerText(), /You sowed 4 stones from bottom pit 3.*go again/);
  await voice.check();
  await page.evaluate(() => window.finishSpeech());
  await pit(6).click();
  await revision(2);
  await page.waitForTimeout(1200);
  assert.equal(await page.evaluate(() => GNC.app.match.rev), 2);
  await page.evaluate(() => window.finishSpeech());
  await revision(3);
  const lines = await page.evaluate(() => window.said.filter(s => s.includes('sowed')));
  assert.equal(lines.length, 3);
  assert.match(lines[1], /You sowed 5 stones from bottom pit 6/);
  assert.match(lines[2], /The computer sowed .*top pit/);
  assert.match(await page.locator('.mc-notes').innerText(), /moves ahead/);
  await look('mancala');
  await button('Repeat').click();
  await novice.uncheck();
  assert.equal(await page.evaluate(() => window.stops), 2);
  assert.equal(await voice.isVisible(), false);
  await novice.check();
  assert.equal(await voice.isChecked(), false);
  await voice.check();
  await back();
  assert.equal(await page.evaluate(() => window.line), null);
  assert.deepEqual(errors, []);
  console.log('Card turns, keyboard, Mancala coaching, voice queue and cancellation passed');
} finally { await browser.close(); }
