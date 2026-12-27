// 夜のライブ会場: ペンライトを振る観客
import { Actor } from '../actor.js';
import { fanSheet, idolSheet } from '../sprites/live.js';
import { Painter, W, H, clamp, bayer, noise, glow, pline, spriteOf } from '../paint.js';
import { hash2, mulberry32 } from '../rng.js';
import { FrameSprite } from '../loop-sprite.js';
import { newCanvas } from '../raster.js';

const STICK = ['#ff5cb0', '#4ce0ff', '#ffd84c', '#ff5cb0', '#7cff9c', '#4ce0ff', '#c07cff'];
const LAMPS = Array.from({ length: 9 }, (_, i) => 48 + i * 48);
const STAGE_Y = 116;

function paintBack() {
  const p = new Painter();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.ramp(x, y, ['#080614', '#0f0a24', '#1a1038', '#2a174e', '#3e2064'], clamp(0.9 - Math.hypot((x - 240) / 330, (y - 78) / 120)) + (noise(x / 20, y / 20, 3) - 0.5) * 0.15);
  // 両袖の幕
  for (const [x0, s] of [[0, 1], [W - 1, -1]]) for (let i = 0; i < 40; i++) for (let y = 14; y < 122; y++) p.ramp(x0 + i * s, y, ['#1c0a28', '#3a1040', '#681c58', '#a83070'], 0.42 + Math.sin(i * 0.85 + Math.sin(y / 30) * 0.8) * 0.3 - i * 0.006 - (y < 24 ? 0.2 : 0));
  // LED ウォールの枠
  p.rect(92, 16, 296, 88, '#05040e'); p.rect(94, 18, 292, 84, '#0c0a20');
  for (const x of [46, 394]) { p.rect(x, 26, 40, 56, '#05040e'); p.rect(x + 2, 28, 36, 52, '#141034'); }
  // 天井のトラス
  for (let x = 0; x < W; x++) { p.set(x, 4, '#8a84b0'); p.set(x, 5, '#4c4670'); p.set(x, 13, '#6a6490'); p.set(x, 14, '#2c2848'); const k = x % 16; p.set(x, 5 + (k < 8 ? k : 15 - k), '#5c5684'); }
  for (const x of LAMPS) { p.rect(x - 4, 13, 9, 8, '#1c1a30'); p.rect(x - 4, 13, 9, 1, '#6a6490'); p.rect(x - 3, 20, 7, 2, '#fff4ff'); }
  // スピーカーの山
  for (const x of [48, 404]) for (let j = 0; j < 2; j++) { p.rect(x, 84 + j * 17, 28, 16, '#0c0a18'); p.rect(x, 84 + j * 17, 28, 1, '#4c4670'); for (const c of [7, 20]) p.disc(x + c, 92 + j * 17, 5, 5, (a, b, u, v) => p.set(a, b, Math.hypot(u, v) > 0.75 ? '#4c4670' : Math.hypot(u, v) > 0.35 ? '#1c1830' : '#6a6490')); }
  // ステージの床と前面
  for (let y = 102; y < STAGE_Y + 4; y++) { const q = (y - 102) * 1.8; for (let x = 76 - q; x < 404 + q; x++) p.ramp(x, y, ['#1c1440', '#32205e', '#54307c', '#8c4ca0', '#d888c8'], 0.4 + (y - 102) * 0.018 + 0.35 * (1 - Math.abs(x - 240) / 170) + (((x - 240) / (1 + (y - 80) * 0.02)) % 22 < 1 ? -0.2 : 0)); }
  for (let y = STAGE_Y + 4; y < STAGE_Y + 20; y++) for (let x = 44; x < 436; x++) p.ramp(x, y, ['#0a0818', '#15102c', '#241a44'], 0.6 - (y - STAGE_Y) * 0.03 + (x % 28 === 0 ? -0.3 : 0));
  return p.canvas();
}

export class LiveScene {
  id = 'live';
  constructor() {
    this.back = paintBack();
    const fan = fanSheet(), idol = idolSheet();
    this.actors = [];
    for (let r = 0; r < 7; r++) for (let i = 0; i < 20; i++) {
      const id = this.actors.length, x = 2 + i * 25 + (r % 2) * 12 + Math.round((hash2(i, r, 1) - 0.5) * 5), y = 178 + r * 19 + Math.round((hash2(i, r, 2) - 0.5) * 3);
      this.actors.push(new Actor({ id, x, y, sheet: fan, variant: Math.floor(hash2(i, r, 3) * 5), extra: { row: r, color: STICK[Math.floor(hash2(i, r, 4) * STICK.length)] } }));
    }
    // 踊り手の振り付けは「揃っていてほしい」動き。共有時計で完全同期させる
    this.idols = [0, 1, 2].map((v) => ({ v, x: 176 + v * 64, y: STAGE_Y - (v === 1 ? 0 : 4), sheet: idol, sprite: new FrameSprite(idol.anims) }));
    this.idols.forEach((d) => d.sprite.play('idle'));
    const r = mulberry32(3);
    this.confetti = Array.from({ length: 70 }, () => ({ x: r() * W, y: r() * 300, s: 14 + r() * 22, p: r() * 9, c: STICK[(r() * 7) | 0] }));
    // 手前の列ほど暗く沈める
    this.shade = new Map();
  }
  shaded(img, row) {
    const key = row;
    let m = this.shade.get(img);
    if (!m) this.shade.set(img, (m = []));
    if (!m[key]) {
      const c = newCanvas(img.width, img.height), x = c.getContext('2d');
      x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(16,8,44,${0.1 + row * 0.085})`; x.fillRect(0, 0, c.width, c.height);
      m[key] = c;
    }
    return m[key];
  }
  drawBack(l, g, t) {
    l.drawImage(this.back, 0, 0);
    // LED ウォール: イコライザーと回る光輪
    const beat = Math.abs(Math.cos(t * Math.PI));
    for (let i = 0; i < 48; i++) {
      const h = Math.round((0.25 + 0.75 * noise(i * 0.7, t * 3.2, 8)) * (18 + 22 * (1 - Math.abs(i - 23.5) / 24)) * (0.7 + beat * 0.45));
      for (let k = 0; k < h; k += 3) { l.fillStyle = k > 32 ? '#fff0ff' : k > 20 ? '#ff7cc8' : k > 9 ? '#a050e8' : '#4038b0'; l.fillRect(97 + i * 6, 100 - k, 5, 2); }
    }
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 + t * 0.5, r = 30 + (i % 2) * 5 + beat * 3;
      l.fillStyle = i % 2 ? '#ff9ad8' : '#8cf0ff'; l.fillRect((240 + Math.cos(a) * r) | 0, (56 + Math.sin(a) * r) | 0, 2, 2);
    }
    // 袖のスクリーン: 鼓動するハート
    for (const x of [66, 414]) {
      const s = 0.8 + beat * 0.35;
      for (let j = -12; j < 13; j++) for (let i = -14; i < 15; i++) { const u = i / 12 / s, v = -j / 11 / s; if ((u * u + v * v - 0.6) ** 3 - u * u * v ** 3 < 0) { l.fillStyle = v > 0.2 && u < 0 ? '#ffc0e4' : '#ff5cb0'; l.fillRect(x + i, 54 + j, 1, 1); } }
      glow(g, x, 54, 34, '#ff4ca8', 0.35 + beat * 0.2);
    }
    // ステージ前縁の電飾
    for (let i = 0; i < 56; i++) { const on = (i + Math.floor(t * 8)) % 4 === 0; l.fillStyle = on ? '#fff4c0' : '#8c4c9c'; l.fillRect(46 + i * 7, STAGE_Y + 4, 3, 2); if (on) glow(g, 47 + i * 7, STAGE_Y + 5, 5, '#ffb0e0', 0.5); }
    glow(g, 240, 66, 150, '#8038d0', 0.4 + beat * 0.12);
    // サーチライト
    LAMPS.forEach((x, i) => {
      const a = Math.sin((t * Math.PI) / 2 + i * 0.7) * 0.5 + (240 - x) / 700, len = 215, c = ['255,92,180', '90,210,255', '190,120,255'][i % 3];
      const gr = g.createLinearGradient(x, 20, x + Math.sin(a) * len, 20 + Math.cos(a) * len);
      gr.addColorStop(0, `rgba(${c},.55)`); gr.addColorStop(0.45, `rgba(${c},.16)`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - 2, 20); g.lineTo(x + 2, 20);
      g.lineTo(x + Math.sin(a + 0.1) * len, 20 + Math.cos(a + 0.1) * len); g.lineTo(x + Math.sin(a - 0.1) * len, 20 + Math.cos(a - 0.1) * len); g.fill();
      glow(g, x, 21, 9, '#ffffff', 0.7);
    });
    // 踊り手
    const f = Math.floor(t * 10) % 20;
    for (const d of this.idols) {
      const img = d.sheet.frames[d.v].idle[f].r;
      l.fillStyle = 'rgba(20,8,50,.5)'; l.fillRect(d.x - 9, d.y - 2, 18, 3);
      l.drawImage(img, d.x - img.ox, d.y - img.oy);
      glow(g, d.x, d.y - 24, 34, ['#4ca8ff', '#ff70b8', '#ffc040'][d.v], 0.26);
    }
  }
  drawShadows() {}
  drawActor(l, g, a) {
    const { img, tag } = spriteOf(a);
    const x = Math.round(a.x), y = Math.round(a.y);
    for (const pass of [0, 1]) {
      if (pass === 0) l.drawImage(this.shaded(img, a.row), x - img.ox, y - img.oy);
      else for (const [h, e] of tag.sticks) {
        l.fillStyle = a.color; pline(l, x + h[0] - 0.5, y + h[1] - 1, x + e[0] - 0.5, y + e[1], 2);
        l.fillStyle = '#ffffff'; pline(l, x + h[0] * 0.7 + e[0] * 0.3, y + h[1] * 0.7 + e[1] * 0.3, x + h[0] * 0.1 + e[0] * 0.9, y + h[1] * 0.1 + e[1] * 0.9);
        const mx = x + (h[0] + e[0]) / 2, my = y + (h[1] + e[1]) / 2;
        glow(g, mx, my, 13, a.color, 0.62); glow(g, x + e[0], y + e[1], 7, a.color, 0.5);
      }
    }
  }
  labelY() { return 66; }
  drawFront(l, g, t) {
    for (const c of this.confetti) {
      const y = ((c.y + t * c.s) % 300) - 20, x = c.x + Math.sin(t * 1.4 + c.p) * 8, w = Math.abs(Math.sin(t * 4 + c.p)) * 2.4;
      l.fillStyle = c.c; l.fillRect(x | 0, y | 0, 1 + (w | 0), 2);
    }
  }
}
