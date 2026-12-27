// #view キャンバスだけを PNG に書き出す: node view.mjs "<query>" <out> <ticks> [JS] [拡大する範囲 x,y,w,h,倍率]
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
const [, , query, out, ticks = 100, js = '', crop] = process.argv;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${process.env.BASE || 'http://localhost:8791'}/index.html?capture=1&${query}`, { waitUntil: 'load' });
await page.waitForFunction('window.ready === true');
if (js) await page.evaluate(js);
await page.evaluate((n) => window.lab.run(n), +ticks);
const url = await page.evaluate((c) => {
  const v = window.lab.view;
  if (!c) return v.toDataURL();
  const [x, y, w, h, s] = c.split(',').map(Number), q = document.createElement('canvas');
  q.width = w * s; q.height = h * s; const g = q.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(v, x, y, w, h, 0, 0, w * s, h * s); return q.toDataURL();
}, crop);
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await browser.close();
