// 夕暮れの農場: 鶏とひよこ
import { Actor } from '../actor.js';
import { henSheet, chickSheet } from '../sprites/hen.js';
import { Painter, W, H, fbm, noise, clamp, bayer, glow, pline, spriteOf } from '../paint.js';
import { newCanvas } from '../raster.js';
import { hash2, mulberry32 } from '../rng.js';

const HORIZON = 112;
const POND = { x: 92, y: 158, rx: 62, ry: 15 };
const inPond = (x, y, m = 1) => ((x - POND.x) / (POND.rx * m)) ** 2 + ((y - POND.y) / (POND.ry * m)) ** 2 < 1;

function paintBack() {
  const p = new Painter();
  const SKY = ['#2c2358', '#43296a', '#643178', '#8c3d80', '#b84d7c', '#dc6672', '#f28564', '#fba760', '#ffc96e', '#ffe290'];
  for (let y = 0; y < HORIZON + 10; y++) for (let x = 0; x < W; x++) p.ramp(x, y, SKY, (y / HORIZON) ** 1.15 * 0.98 + 0.06 * (1 - Math.abs(x - 118) / 360), 1.1);
  // 太陽とかさ
  p.disc(118, 72, 62, 50, (x, y, u, v) => { const r = Math.hypot(u, v); if (1 - r > 0.55 + bayer(x, y) * 0.9) p.set(x, y, '#ffe9a0', 0.55); });
  p.disc(118, 72, 17, 17, (x, y, u, v) => p.set(x, y, Math.hypot(u, v) > 0.86 ? '#ffe48c' : '#fffbe0'));
  // たなびく雲。下側を夕日で焼く
  for (let y = 4; y < 98; y++) for (let x = 0; x < W; x++) {
    const n = fbm(x / 74 + 3, y / 13, 21) - 0.5 + 0.12 * Math.sin(y / 11), below = fbm(x / 74 + 3, (y + 3) / 13, 21) - 0.5 + 0.12 * Math.sin((y + 3) / 11);
    if (Math.hypot(x - 118, y - 72) < 24 + noise(x / 6, y / 4, 2) * 6) continue; // 太陽の前は空けておく
    if (n > 0.1 + bayer(x, y) * 0.035) {
      const lit = below < 0.1, t = y / 98;
      p.set(x, y, lit ? (t > 0.45 ? '#fff0b0' : '#ffb27a') : n > 0.2 ? (t > 0.55 ? '#d8707a' : '#6a3a80') : (t > 0.55 ? '#f59a74' : '#9a4a86'), lit ? 1 : 0.85);
    }
  }
  // 遠くの山なみ（空気遠近で奥ほど空の色に寄せる）
  const ridges = [[97, 22, 60, '#b45a80', '#d4767c', 31], [101, 18, 44, '#84477a', '#a85a7a', 47], [109, 12, 33, '#5a3c66', '#7c5068', 58]];
  for (const [base, amp, freq, c, lit, sd] of ridges) for (let x = 0; x < W; x++) {
    const h = (q) => base - fbm(q / freq, 0.5, sd) * amp * 1.5 + amp * 0.5, top = h(x);
    // 太陽の側を向いた斜面だけ、傾きに応じた深さまでディザで明るくする
    const slope = clamp((x < 118 ? h(x - 4) - h(x + 4) : h(x + 4) - h(x - 4)) * -0.22, 0, 1);
    for (let y = Math.floor(top); y < HORIZON + 14; y++) p.set(x, y, slope * (1 - (y - top) / 15) > 0.3 + bayer(x, y) * 0.55 ? lit : c);
  }
  // 中景: 麦畑のうね
  for (let y = HORIZON - 4; y < 134; y++) for (let x = 0; x < W; x++) {
    const edge = HORIZON - 1 + Math.sin(x / 70) * 3;
    if (y < edge) continue;
    const row = Math.sin((x - 240) / (1.2 + (y - edge) * 0.32) + y * 0.4), t = 0.5 + row * 0.25 + (noise(x / 2, y, 5) - 0.5) * 0.5;
    p.ramp(x, y, ['#7a4c3c', '#a8703c', '#d89a44', '#f4c45c', '#ffe48c'], t);
  }
  // 地面: 草地と土の庭
  const GRASS = ['#253f3c', '#335640', '#4a7044', '#6b8c46', '#96a84c', '#c4c25c'], DIRT = ['#6a4038', '#8c583e', '#ae7648', '#ca965a', '#e4b874'];
  const dirtAt = (x, y) => 1 - Math.hypot((x - 262) / 225, (y - 200) / 62) + (fbm(x / 26, y / 13, 77) - 0.5) * 0.9;
  for (let y = 127; y < H; y++) for (let x = 0; x < W; x++) {
    const d = (y - 127) / (H - 127), dirt = dirtAt(x, y), sun = 0.22 * (1 - Math.abs(x - 150) / 300);
    if (dirt > 0.16 + bayer(x, y) * 0.12) p.ramp(x, y, DIRT, 0.66 - d * 0.22 + sun + (fbm(x / 9, y / 4, 90) - 0.5) * 0.75);
    else p.ramp(x, y, GRASS, 0.72 - d * 0.5 + sun + (fbm(x / 15, y / 6, 70) - 0.5) * 0.85 - (dirt > 0 ? 0.12 : 0));
  }
  // 池（動く水面は draw で重ねる）
  p.disc(POND.x, POND.y, POND.rx + 5, POND.ry + 3.5, (x, y, u, v) => { if (Math.hypot(u, v) < 0.93 + noise(x / 5, y / 3, 8) * 0.1) p.set(x, y, v < 0 ? '#5c3c38' : '#a8784c'); });
  p.disc(POND.x, POND.y, POND.rx, POND.ry, (x, y, u, v) => p.ramp(x, y, ['#4a3a70', '#7c4a80', '#bc647c', '#ee9068', '#ffc474'], 0.75 - v * 0.35 - Math.abs(u) * 0.25, 1));

  tree(p, 28, 128, 34, 30, 3); tree(p, 452, 130, 33, 32, 9); tree(p, 282, 119, 13, 12, 12); tree(p, 172, 118, 10, 10, 14); tree(p, 190, 119, 13, 14, 15);
  windmill(p, 234, 121);
  barn(p, 322, 128);
  // 柵と、手前へ伸びる長い影
  for (let x = 0; x < W; x++) if (x < 304 || x > 424) {
    p.rect(x, 128, 1, 2, x % 19 < 12 ? '#e8b478' : '#c08a5c'); p.set(x, 130, '#5a3438');
    p.rect(x, 134, 1, 2, x % 23 < 14 ? '#d8a068' : '#b07c50'); p.set(x, 136, '#5a3438');
  }
  for (let x = 6; x < W; x += 22) if (x < 304 || x > 424) {
    for (let i = 0; i < 22; i++) p.rect(x + 2 + i * 0.7, 141 + i, 2, 1, '#2c2a40', 0.32);
    p.rect(x, 123, 4, 19, '#c08a5c'); p.rect(x, 123, 1, 19, '#ffe0a0'); p.rect(x + 3, 124, 1, 18, '#6a4040'); p.rect(x, 122, 4, 1, '#ffeab8');
  }
  hay(p, 446, 168, 17); hay(p, 468, 180, 19); hay(p, 292, 139, 9);
  // 草むら・花・小石・まかれた餌
  const r = mulberry32(5);
  for (let i = 0; i < 1500; i++) {
    const x = r() * W, y = 130 + r() ** 0.8 * 140, dirt = dirtAt(x, y);
    if (inPond(x, y, 1.12)) continue;
    const k = r();
    if (dirt < 0.12) {
      if (k < 0.72) { const h = 2 + r() * 3 + y / 90, c = r() < 0.5 ? '#b8bc58' : r() < 0.6 ? '#e8d878' : '#2e4c3c'; p.line(x, y, x + (r() - 0.4) * 2.5, y - h, c); }
      else if (k < 0.8) { const c = ['#ff8a9c', '#fff2c0', '#ffc848', '#d890e8'][(r() * 4) | 0]; p.set(x, y - 3, c); p.set(x - 1, y - 4, c); p.set(x + 1, y - 4, c); p.set(x, y - 5, c); p.set(x, y - 4, '#fff8d8'); p.line(x, y - 2, x, y, '#4a7044'); }
    } else if (k < 0.12) { p.rect(x, y, 2 + r() * 2, 1, '#f0d098'); p.rect(x, y + 1, 3, 1, '#7a5044'); }
    else if (k < 0.45) p.set(x, y, '#ffe890');
  }
  return p.canvas();
}
function tree(p, x, y, rx, ry, seed) {
  const h = ry * 1.1;
  for (let i = 0; i < 26; i++) p.disc(x + 10 + i * 1.3, y + 6 + i, rx * 0.55, 2.4, (a, b) => { if (bayer(a, b) > -0.2 + i * 0.012 && b > 128) p.set(a, b, '#2c2a40', 0.1); });
  for (let j = 0; j < h; j++) { const w = Math.max(2, rx * 0.12 + (j / h) ** 4 * rx * 0.12); for (let i = -w; i < w; i++) p.set(x + i, y - h + j, i < -w * 0.4 ? '#e09a64' : i < w * 0.3 ? '#8a4c44' : '#4a2c40'); }
  p.foliage(x, y - h - ry * 0.35, rx, ry, ['#2c2e48', '#3e4c48', '#66743e', '#b49a40', '#f8d468'], seed);
}
function windmill(p, x, y) {
  for (let j = 0; j < 44; j++) { const w = 6 + j * 0.13; for (let i = -w; i <= w; i++) p.ramp(x + i, y - 44 + j, ['#7c4c5c', '#b87c70', '#e8b488', '#ffe4b0'], 0.85 - (i + w) / (w * 2) * 0.8 + ((j % 6) === 0 ? -0.25 : 0)); }
  for (let j = 0; j < 9; j++) p.rect(x - j, y - 53 + j, j * 2 + 1, 1, j % 3 ? '#8c3848' : '#5a2840');
  p.rect(x - 2, y - 28, 4, 6, '#ffd870'); p.rect(x - 2, y - 28, 4, 1, '#5a3040'); p.rect(x - 3, y - 12, 6, 12, '#4c2c3c');
}
function barn(p, x, y) {
  const w = 84, wall = 38, RED = ['#5a1c34', '#86283a', '#b43c40', '#d85c48', '#f48c5c'];
  // 側面の壁と縦板
  p.shadeRect(x, y - wall, w, wall, (a, b, u, v) => p.ramp(a, b, RED, 0.78 - u * 0.45 - v * 0.12 + ((a - x) % 6 === 0 ? -0.24 : 0) + (noise(a / 2, b / 9, 4) - 0.5) * 0.25));
  // 腰折れ屋根
  for (let j = 0; j < 34; j++) {
    const half = j < 14 ? 8 + j * 2 : 36 + (j - 14) * 0.62, cx = x + w / 2, by = y - wall - 34 + j;
    for (let i = -half; i <= half; i++) {
      const edge = Math.abs(i) > half - 3;
      if (edge) p.set(cx + i, by, i < 0 ? '#ffe6b8' : '#c89080');
      else p.ramp(cx + i, by, RED, 0.74 - (i + half) / (half * 2) * 0.42 + ((i + 200 | 0) % 6 === 0 ? -0.22 : 0));
    }
  }
  p.rect(x - 2, y - wall - 1, w + 4, 2, '#ffe0b0'); p.rect(x - 2, y - wall + 1, w + 4, 1, '#6a2c3c');
  p.rect(x + 34, y - wall - 24, 16, 15, '#fff0c8'); p.rect(x + 36, y - wall - 22, 12, 12, '#ffc858'); p.rect(x + 41, y - wall - 22, 2, 12, '#c87848'); p.rect(x + 36, y - wall - 17, 12, 2, '#c87848');
  // 大扉と X 字の筋交い
  p.rect(x + 26, y - 30, 33, 30, '#ffe6bc'); p.rect(x + 28, y - 28, 29, 28, '#7c2838');
  for (const o of [0, 1]) { p.line(x + 28, y - 28 + o, x + 41, y - 2 + o, '#f0c8a0'); p.line(x + 41, y - 28 + o, x + 28, y - 2 + o, '#f0c8a0'); p.line(x + 43, y - 28 + o, x + 56, y - 2 + o, '#e0b090'); p.line(x + 56, y - 28 + o, x + 43, y - 2 + o, '#e0b090'); }
  p.rect(x + 41, y - 28, 2, 28, '#ffe6bc');
  for (const wx of [8, 67]) { p.rect(x + wx, y - 26, 11, 11, '#ffe6bc'); p.rect(x + wx + 1, y - 25, 9, 9, '#ffcc60'); p.rect(x + wx + 5, y - 25, 1, 9, '#c07848'); p.rect(x + wx + 1, y - 21, 9, 1, '#c07848'); }
  // サイロ
  p.shadeRect(x + w + 3, y - 66, 20, 66, (a, b, u, v) => p.ramp(a, b, ['#5c405c', '#94687a', '#d09c8c', '#ffdca8'], 0.95 - u * 0.9 + ((b - y) % 9 === 0 ? -0.25 : 0)));
  p.disc(x + w + 13, y - 66, 10, 9, (a, b, u, v) => { if (v < 0.1) p.ramp(a, b, ['#5a2840', '#8c3848', '#c85c50', '#ffa070'], 0.55 - u * 0.5 - v * 0.2); });
  for (let i = 0; i < 24; i++) p.rect(x + 6 + i, y + i * 0.6, w + 14, 1, '#2c2a40', 0.05);
}
function hay(p, x, y, r) {
  p.disc(x + 8, y + r * 0.4, r * 1.3, 4, (a, b) => p.set(a, b, '#2c2a40', 0.35));
  p.disc(x, y - r * 0.4, r, r * 0.85, (a, b, u, v) => { const q = Math.hypot(u, v); p.ramp(a, b, ['#7a4838', '#b87c3c', '#e4b048', '#ffdc74', '#fff0a8'], 0.72 - u * 0.25 - v * 0.3 + Math.sin(q * r * 1.6) * 0.16 + (hash2(a, b, 6) - 0.5) * 0.2 - (q > 0.93 ? 0.3 : 0)); });
}

export class FarmScene {
  id = 'farm';
  hasWalk = true;
  constructor() {
    this.back = paintBack();
    const hen = henSheet(), chick = chickSheet(), r = mulberry32(11);
    this.actors = [];
    // 重ならない位置へばらまく（最良候補法）
    const pts = [];
    const place = (n, sheet, primary, gap) => {
      for (let i = 0; i < n; i++) {
        let best = null, bd = -1;
        // 左右同数にして、比較モードでも公平に見えるようにする
        const half = i % 2;
        for (let k = 0; k < 40; k++) {
          const x = half * 240 + 14 + r() * 212, y = 152 + r() * 112;
          if (inPond(x, y - 2, 1.35) || (x > 420 && y < 192)) continue;
          const d = Math.min(...pts.map((q) => Math.hypot(q[0] - x, (q[1] - y) * 2.2)), 999);
          if (d > bd) { bd = d; best = [x, y]; }
        }
        pts.push(best);
        const v = primary ? [0, 0, 1, 0, 2, 0, 1][(i >> 1) % 7] : 0;
        this.actors.push(new Actor({ id: this.actors.length, x: Math.round(best[0]), y: Math.round(best[1]), sheet, variant: v, dir: r() < 0.5 ? 1 : -1, primary }));
      }
    };
    place(34, hen, true); place(12, chick, false);
    this.motes = Array.from({ length: 46 }, () => ({ x: r() * W, y: 60 + r() * 200, s: 0.4 + r(), p: r() * 9 }));
    this.stalks = Array.from({ length: 120 }, () => { const e = r() < 0.5 ? -1 : 1, u = r() ** 1.5; return { x: e < 0 ? u * 130 : W - u * 130, h: 14 + (1 - u) * 26 * (0.6 + r() * 0.6), p: r(), c: r() }; }).sort((a, b) => a.h < b.h ? 1 : -1);
    this.shadow = newCanvas(W, H);
    this.sil = new Map();
  }
  silhouette(img) {
    if (!this.sil.has(img)) {
      const c = newCanvas(img.width, img.height), x = c.getContext('2d');
      x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#2a2444'; x.fillRect(0, 0, c.width, c.height);
      this.sil.set(img, c);
    }
    return this.sil.get(img);
  }
  drawBack(l, g, t) {
    l.drawImage(this.back, 0, 0);
    // 池は「アニメーションタイル」。隣と模様がつながる必要があるので、全タイルが同じ時計で動く
    const f = Math.floor(t * 4) % 8;
    for (let y = -14; y < 15; y += 2) for (let x = -60; x < 60; x++) {
      const wx = POND.x + x, wy = POND.y + y;
      if (!inPond(wx, wy, 0.94)) continue;
      const tx = ((wx % 32) + 32) % 32, v = Math.sin(((tx + f * 4) / 32) * Math.PI * 2 + y * 1.3) + Math.sin((tx / 16) * Math.PI * 2 - y * 0.8);
      if (v > 1.25) { l.fillStyle = v > 1.65 ? '#fff4c8' : '#ffc890'; l.fillRect(wx, wy, 1, 1); }
    }
    // 風車の羽根
    for (let i = 0; i < 4; i++) {
      const a = (t * Math.PI) / 4 + (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a), X = 234, Y = 74;
      l.fillStyle = '#5a3040'; pline(l, X, Y, X + c * 27, Y + s * 27);
      l.fillStyle = c * -0.6 + s * -0.6 > 0 ? '#fff0cc' : '#e0a88c';
      for (let k = 7; k < 26; k += 1) pline(l, X + c * k - s * 1.5, Y + s * k + c * 1.5, X + c * k - s * 6, Y + s * k + c * 6);
      l.fillStyle = '#8c5050'; for (let k = 9; k < 26; k += 5) pline(l, X + c * k - s * 1.5, Y + s * k + c * 1.5, X + c * k - s * 6, Y + s * k + c * 6);
    }
    l.fillStyle = '#5a3040'; l.fillRect(232, 72, 5, 5);
    glow(g, 118, 72, 110, '#ff9a50', 0.45); glow(g, 118, 72, 36, '#fff0b0', 0.4);
    for (const [x, y, r] of [[364, 73, 20], [336, 107, 13], [395, 107, 13], [234, 96, 9]]) glow(g, x, y, r, '#ffb040', 0.42 + Math.sin(t * 5 + x) * 0.03);
  }
  drawShadows(l, actors) {
    const s = this.shadow.getContext('2d');
    s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, W, H);
    s.imageSmoothingEnabled = false;
    for (const a of actors) {
      const { img } = spriteOf(a);
      // 足元を軸に上下反転＋斜めに倒し、手前右へ伸びる夕方の影にする
      s.setTransform(1, 0, -0.62, -0.5, Math.round(a.x), Math.round(a.y));
      s.drawImage(this.silhouette(img), -img.ox, -img.oy);
    }
    l.globalAlpha = 0.5; l.drawImage(this.shadow, 0, 0); l.globalAlpha = 1;
  }
  drawActor(l, _g, a) {
    const { img } = spriteOf(a);
    l.drawImage(img, Math.round(a.x) - img.ox, Math.round(a.y) - img.oy);
  }
  labelY(a) { return a.primary ? 38 : 20; }
  drawFront(l, g, t) {
    for (const s of this.stalks) {
      const sw = Math.sin(t * Math.PI + s.x * 0.03) * 2.5 + Math.sin(t * Math.PI * 2 + s.p * 9) * 0.6;
      const tip = [s.x + sw, H - s.h];
      l.fillStyle = s.c < 0.5 ? '#2c2440' : s.c < 0.8 ? '#5c3a48' : '#a8683c';
      pline(l, s.x, H, s.x + sw * 0.35, H - s.h * 0.55); pline(l, s.x + sw * 0.35, H - s.h * 0.55, ...tip);
      for (let k = 0; k < 5; k++) { l.fillStyle = s.c < 0.5 ? '#4a3048' : k % 2 ? '#ffd070' : '#d08a44'; l.fillRect(Math.round(tip[0]) + (k % 2), Math.round(tip[1]) + k * 2 - 2, 2, 2); }
    }
    for (const m of this.motes) {
      const x = (m.x + t * 7 * m.s) % W, y = m.y + Math.sin(t * 0.9 * m.s + m.p) * 7;
      l.fillStyle = '#fff2b8'; l.globalAlpha = 0.55 + Math.sin(t * 2 + m.p) * 0.4; l.fillRect(x | 0, y | 0, 1, 1); l.globalAlpha = 1;
      glow(g, x, y, 4, '#ffd070', 0.3);
    }
  }
}
