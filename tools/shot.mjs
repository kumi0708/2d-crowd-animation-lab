// 任意のページを 1 枚撮る開発ツール: node shot.mjs <path> <out.png> [w] [h] [評価する JS]
import puppeteer from 'puppeteer-core';
const [, , path, out, w = 1400, h = 1000, js] = process.argv;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => console.log('[console]', m.text()));
await page.setViewport({ width: +w, height: +h });
await page.goto((process.env.BASE || 'http://localhost:8791') + path, { waitUntil: 'load' });
await page.waitForFunction('window.ready === true', { timeout: 30000 });
if (js) console.log(await page.evaluate(js));
await page.screenshot({ path: out });
await browser.close();
