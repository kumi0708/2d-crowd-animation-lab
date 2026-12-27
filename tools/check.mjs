// 画面を実際に操作して挙動を確かめる: node check.mjs logic | live [スクリーンショットの出力先]
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://localhost:8791';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const page = await browser.newPage();
page.setDefaultTimeout(12000);
const part = process.argv[2];
let errors = 0;
page.on('pageerror', (e) => { errors++; console.log('[pageerror]', e.message); });
page.on('requestfailed', (r) => { errors++; console.log('[failed]', r.url()); });
await page.setViewport({ width: 1400, height: 1000 });
if (part !== 'live') {
await page.goto(BASE + '/?capture=1&lang=ja'); await page.waitForFunction('window.ready');
const r = await page.evaluate(() => {
  const L = window.lab, out = {}, R = () => L.groups.map((g) => +g.stats.r.toFixed(3)), PEAK = (n = 60) => { let m = 0; for (let i = 0; i < n; i++) { L.run(1); m = Math.max(m, L.groups.at(-1).stats.sw / L.groups.at(-1).stats.points.length); } return +m.toFixed(2); };
  L.run(200); out.compare = R();
  L.startleAll(); L.run(30); out.duringStartle = L.scene.actors.map((a) => a.state).reduce((o, s) => (o[s] = (o[s] || 0) + 1, o), {});
  L.run(200); out.afterStartle = R(); out.homeBack = L.scene.actors.every((a) => a.x === a.homeX);
  L.set({ reroll: false }); L.startleAll(); L.run(230); out.noReroll = R(); L.set({ reroll: true });
  L.set({ mode: 'random' }); out.peakBoth = PEAK(); L.set({ randomProgress: false }); out.peakFrameOnly = PEAK(); L.set({ randomProgress: true });
  L.set({ mode: 'same', spread: 0.1 }); out.speedOnlyStart = R(); L.run(600); out.speedOnly10s = R(); L.set({ spread: 0 });
  L.set({ skipSame: false }); L.run(60); out.noSkipFrozen = [...new Set(L.scene.actors.filter((a) => a.primary).map((a) => a.sprite.frame))]; L.set({ skipSame: true });
  L.set({ mode: 'wave', scene: 'live' }); L.run(77);
  out.wave = Math.max(...L.groups[0].actors.map((a) => { const n = L.clock.time * 10 / 20 - a.x / 216; const d = Math.abs(((n % 1) + 1) % 1 - a.sprite.phase); return Math.min(d, 1 - d) * 20; }));
  L.startleAll(); L.run(120); out.waveAfterStartle = Math.max(...L.groups[0].actors.map((a) => { const n = L.clock.time * 10 / 20 - a.x / 216; const d = Math.abs(((n % 1) + 1) % 1 - a.sprite.phase); return Math.min(d, 1 - d) * 20; }));
  return out;
});
console.log(r);
}
if (part !== 'logic') {
// 実時間の動作とキー操作
await page.goto(BASE + '/?lang=en'); await page.waitForFunction('window.ready');
for (const [key, scene] of [['q', 'farm'], ['w', 'live'], ['e', 'reef']]) {
  await page.keyboard.press(key); await page.waitForFunction((s) => window.lab.state.scene === s, {}, scene);
  const ms = await page.evaluate(() => { const t = performance.now(); for (let i = 0; i < 60; i++) window.lab.run(1); return (performance.now() - t) / 60; });
  const fps = await page.evaluate(() => new Promise((ok) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 1500 ? requestAnimationFrame(f) : ok(Math.round(n / 1.5)); }; f(); }));
  console.log(scene, 'fps', fps, 'cpu ms/frame', ms.toFixed(2));
}
for (const [key, mode] of [['2', 'same'], ['3', 'random'], ['4', 'wave'], ['1', 'compare']]) { await page.keyboard.press(key); if (await page.evaluate(() => window.lab.state.mode) !== mode) { errors++; console.log('key NG', key); } }
await page.click('#view'); await new Promise((f) => setTimeout(f, 120));
console.log('clicked →', await page.evaluate(() => window.lab.scene.actors.filter((a) => a.state !== 'rest').length), 'startled');
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true });
await new Promise((f) => setTimeout(f, 400));
console.log('mobile overflow', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
if (process.argv[3]) { await page.screenshot({ path: process.argv[3] + '/mobile.png', fullPage: true }); await page.setViewport({ width: 1400, height: 1400 }); await page.evaluate(() => window.lab.set({ scene: 'farm' })); await new Promise((f) => setTimeout(f, 2500)); await page.screenshot({ path: process.argv[3] + '/desktop.png' }); }
}
console.log('errors', errors);
await browser.close();
process.exit(errors ? 1 : 0);
