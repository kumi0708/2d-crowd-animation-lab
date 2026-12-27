// README 用の画像・GIF を書き出す開発ツール
//   node tools/serve.mjs   （別ターミナルで）
//   cd tools && npm install && node capture.mjs [名前の一部...]
import puppeteer from 'puppeteer-core';
import gifenc from 'gifenc';
import { writeFileSync, mkdirSync } from 'node:fs';
const { GIFEncoder, quantize, applyPalette } = gifenc;
const BASE = process.env.BASE || 'http://localhost:8791';
const OUT = new URL('../docs/images/', import.meta.url).pathname;
const only = process.argv.slice(2);
const want = (n) => !only.length || only.some((o) => n.includes(o));
mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.setViewport({ width: 1400, height: 1400 });
const open = async (u) => { await page.goto(BASE + u, { waitUntil: 'load' }); await page.waitForFunction('window.ready === true'); };

async function grab([x, y, w, h], s) {
  const b64 = await page.evaluate((x, y, w, h, s) => {
    const c = document.createElement('canvas'); c.width = w * s; c.height = h * s;
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(window.lab.view, x, y, w, h, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data; let b = '';
    for (let i = 0; i < d.length; i += 0x8000) b += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000));
    return btoa(b);
  }, x, y, w, h, s);
  return new Uint8Array(Buffer.from(b64, 'base64'));
}
// 全コマ共通の 255 色パレット + 変化していない画素は透明（256 色目）にして容量を抑える
async function gif(name, { q, setup = '', pre = 120, ticks = 120, every = 4, scale = 2, crop = [0, 0, 480, 270], zoom = 1, at = {} }) {
  if (!want(name)) return;
  await open(`/index.html?capture=1&scale=${scale}&${q}`);
  if (setup) await page.evaluate(setup);
  await page.evaluate((n) => window.lab.run(n), pre);
  const c = crop.map((v) => v * scale), w = c[2] * zoom, h = c[3] * zoom, frames = [];
  for (let t = 0; t < ticks; t += every) { if (at[t]) await page.evaluate(at[t]); await page.evaluate((n) => window.lab.run(n), every); frames.push(await grab(c, zoom)); }
  const pick = [0, 0.33, 0.66, 0.95].map((k) => frames[Math.floor(k * frames.length)]), sample = new Uint8Array(pick.reduce((s, f) => s + f.length, 0));
  pick.reduce((o, f) => (sample.set(f, o), o + f.length), 0);
  const palette = quantize(sample, 255, { format: 'rgb565' }), enc = GIFEncoder();
  let prev;
  frames.forEach((f, i) => {
    const idx = applyPalette(f, palette, 'rgb565'), out = new Uint8Array(idx);
    if (prev) for (let k = 0; k < idx.length; k++) if (idx[k] === prev[k]) out[k] = 255;
    enc.writeFrame(out, w, h, { palette: i ? undefined : [...palette, ...Array(256 - palette.length).fill([0, 0, 0])], delay: Math.round((every / 60) * 100) * 10, transparent: i > 0, transparentIndex: 255, dispose: 1 });
    prev = idx;
  });
  enc.finish(); writeFileSync(OUT + name, enc.bytes());
  console.log(name, `${w}x${h}`, frames.length + 'f', (enc.bytes().length / 1024).toFixed(0) + 'KB');
}
async function png(name, q, setup, ticks, sel) {
  if (!want(name)) return;
  await open(`/index.html?capture=1&${q}`);
  if (setup) await page.evaluate(setup);
  await page.evaluate((n) => window.lab.run(n), ticks);
  if (sel) { await (await page.$(sel)).screenshot({ path: OUT + name }); }
  else { const u = await page.evaluate(() => window.lab.view.toDataURL()); writeFileSync(OUT + name, Buffer.from(u.split(',')[1], 'base64')); }
  console.log(name);
}

for (const L of ['ja', 'en']) {
  await gif(`hero-${L}.gif`, { q: `lang=${L}&scene=farm&mode=compare`, every: 6 });
  await gif(`startle-${L}.gif`, { q: `lang=${L}&scene=farm&mode=compare`, every: 6, ticks: 270, crop: [0, 90, 480, 180], at: { 30: 'window.lab.startleAll()' }, setup: '' });
  await gif(`noreroll-${L}.gif`, { q: `lang=${L}&scene=reef&mode=compare`, every: 6, ticks: 240, crop: [0, 0, 480, 200], setup: 'window.lab.set({reroll:false})', at: { 60: 'window.lab.startleAll()' } });
  for (const m of ['same', 'random', 'wave']) await png(`meters-${m}-${L}.png`, `lang=${L}&scene=live&mode=${m}`, '', 720, '#meters');
  await png(`ui-${L}.png`, `lang=${L}&scene=farm&mode=compare`, 'window.lab.run(400);window.lab.startleAll()', 330, 'main');
  await png(`debug-wave-${L}.png`, `scale=2&lang=${L}&scene=live&mode=wave`, 'window.lab.set({debug:true})', 100);
  if (want('fig-' + L)) {
    await open(`/tools/figures.html?lang=${L}`); mkdirSync(OUT + L, { recursive: true });
    for (const f of await page.$$('figure')) { const n = await f.evaluate((e) => e.dataset.name); await (await f.$('canvas')).screenshot({ path: `${OUT}${L}/${n}.png` }); }
    console.log('figures', L);
  }
}
for (const s of ['farm', 'live', 'reef']) await png(`scene-${s}.png`, `scale=3&nolabels=1&mode=random&scene=${s}`, '', 100);
await gif('live-wave.gif', { q: 'nolabels=1&scene=live&mode=wave', every: 6 });
await gif('reef-wave.gif', { q: 'nolabels=1&scene=reef&mode=wave', every: 6 });
for (const m of ['same', 'random', 'wave']) await gif(`mode-${m}.gif`, { q: `nolabels=1&scene=live&mode=${m}`, every: 6, crop: [120, 112, 240, 150] });
if (want('layers')) { // 合成の工程
  await open('/index.html?capture=1&nolabels=1&mode=random&scene=farm'); await page.evaluate(() => window.lab.run(100));
  for (const k of ['back', 'shadow', 'low', 'glow']) { const u = await page.evaluate((k) => window.lab.layer(k), k); writeFileSync(`${OUT}layer-${k}.png`, Buffer.from(u.split(',')[1], 'base64')); }
  console.log('layers');
}
await browser.close();
