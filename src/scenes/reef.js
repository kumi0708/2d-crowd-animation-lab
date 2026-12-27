// 海底神殿: クラゲと海藻と小魚の群れ
import { Actor } from '../actor.js';
import { jellySheet, kelpSheet, fishSheet, jellyPulse } from '../sprites/reef.js';
import { Painter, W, H, fbm, noise, clamp, bayer, glow, spriteOf } from '../paint.js';
import { hash2, mulberry32 } from '../rng.js';

const GLOW = ['#ff70e0', '#50d8ff', '#ffb050'];
const floorAt = (x) => 226 + Math.sin(x / 60) * 5 + fbm(x / 34, 1, 12) * 14;

function paintBack() {
  const p = new Painter();
  const SEA = ['#050c2a', '#071640', '#0a2458', '#0c3a74', '#10588e', '#1a7ca6', '#30a4ba', '#6cd0cc'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.ramp(x, y, SEA, 1.02 - (y / H) * 0.98 - Math.abs(x - 270) / 900 + (fbm(x / 80, y / 30, 2) - 0.5) * 0.12);
  // 遠景の岩山
  for (const [base, amp, fr, c, lit, sd] of [[158, 74, 52, '#0e4a7c', '#16608c', 4], [190, 70, 38, '#0a3464', '#114a78', 9]]) for (let x = 0; x < W; x++) {
    const h = (q) => base - (fbm(q / fr, 0, sd) - 0.42) * amp * 2, top = h(x);
    const slope = clamp((h(x + 5) - h(x - 5)) * 0.07, 0, 1);
    for (let y = top | 0; y < H; y++) p.set(x, y, slope * (1 - (y - top) / 46) + (fbm(x / 9, y / 14, sd) - 0.5) * 0.7 > 0.34 + bayer(x, y) * 0.3 ? lit : c);
  }
  ruins(p);
  // 砂地と風紋
  for (let x = 0; x < W; x++) for (let y = floorAt(x) | 0; y < H; y++) {
    const d = y - floorAt(x);
    p.ramp(x, y, ['#122a54', '#1c4470', '#326488', '#5c8c9c', '#98bca8', '#d8e4bc'], 0.74 - d * 0.012 + Math.sin(d * 1.5 + Math.sin(x / 13) * 1.8 + x / 25) * 0.1 + (hash2(x, y, 3) - 0.5) * 0.12 - Math.abs(x - 260) / 900);
  }
  // サンゴ
  const r = mulberry32(8);
  const branch = (x, y, a, len, w, c) => {
    if (len < 3) { p.disc(x, y, 1.8, 1.8, c[3]); return; }
    const x2 = x + Math.sin(a) * len, y2 = y - Math.cos(a) * len;
    for (let i = 0; i <= len; i++) { const q = i / len, X = x + (x2 - x) * q, Y = y + (y2 - y) * q; for (let k = -w; k <= w; k++) p.set(X + k, Y, k < -w * 0.3 ? c[2] : k < w * 0.4 ? c[1] : c[0]); p.set(X - w, Y, c[3]); }
    const n = r() < 0.4 ? 3 : 2;
    for (let k = 0; k < n; k++) branch(x2, y2, a + (k - (n - 1) / 2) * 0.75 + (r() - 0.5) * 0.3, len * (0.62 + r() * 0.2), w * 0.72, c);
  };
  const PINK = ['#5c1c50', '#a83468', '#f0647c', '#ffb4a4'], ORG = ['#6c2c34', '#c05434', '#ff9448', '#ffdc94'], VIO = ['#2c1c60', '#5a38a0', '#9c68e0', '#dcb4ff'], TEAL = ['#0c3c50', '#147474', '#30b8a0', '#a0f4d0'];
  const brain = (x, y, s, c) => p.disc(x, y, s, s * 0.78, (a, b, u, v) => { if (v < 0.75) p.ramp(a, b, c, 0.62 - u * 0.2 - v * 0.42 + Math.sin(a * 1.1 + Math.sin(b * 0.9) * 2.2) * 0.15); });
  const tubes = (x, y, c) => { for (const [dx, h, w] of [[-9, 18, 3], [8, 22, 3.4], [-2, 29, 4]]) { for (let j = 0; j < h; j++) for (let i = -w; i <= w; i++) p.ramp(x + dx + i, y - j, c, 0.55 - i / w * 0.35 + j / h * 0.2); p.disc(x + dx, y - h, w + 0.6, 1.9, c[3]); p.disc(x + dx, y - h, w - 1.2, 1, c[0]); } };
  const fan = (x, y, s, c) => { for (let a = -1.15; a < 1.15; a += 0.06) for (let q = 3; q < s * (1 - Math.abs(a) * 0.14) + noise(a * 5, 1, x) * 4; q++) { const X = x + Math.sin(a) * q, Y = y - Math.cos(a) * q; if ((q % 5 < 1.2) || Math.abs(((a * 7) % 1)) < 0.35) p.set(X, Y, q > s * 0.85 ? c[3] : q > s * 0.4 ? c[2] : c[1]); } };
  fan(92, 248, 30, VIO); fan(392, 246, 34, PINK);
  branch(34, 256, 0.05, 17, 3.2, PINK); branch(446, 258, -0.1, 19, 3.4, ORG); branch(154, 262, 0.12, 10, 2, TEAL); branch(330, 264, -0.05, 11, 2.2, VIO);
  tubes(66, 262, ORG); tubes(416, 266, TEAL); tubes(236, 268, VIO);
  brain(112, 264, 17, TEAL); brain(12, 266, 20, ORG); brain(470, 266, 18, PINK); brain(364, 268, 15, ORG); brain(196, 270, 11, PINK);
  for (let i = 0; i < 90; i++) { const x = r() * W, y = floorAt(x) + 4 + r() * 36; p.rect(x, y, 2 + r() * 2, 1, ['#f0ecc8', '#0e2850', '#ff9a90', '#7cc0b4'][(r() * 4) | 0]); }
  star(p, 268, 252, '#ff8458', '#ffd0a0'); star(p, 138, 246, '#e85c9c', '#ffc0dc');
  return p.canvas();
}
function star(p, x, y, c, l) { for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 - 1.57; for (let q = 0; q < 6; q++) { p.set(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.7, q < 5 ? c : l); if (q < 3) p.set(x + 1 + Math.cos(a) * q, y + Math.sin(a) * q * 0.7, c); } } p.set(x, y, l); }
function ruins(p) {
  const C = ['#143c68', '#24608c', '#4488a8', '#7cbcc4', '#d0f0dc'];
  const column = (x, y, h, w, broken) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (broken && j < 5 + noise(i / 3, 2, x) * 9) continue; p.ramp(x + i, y - h + j, C, 0.8 - (i / w) * 0.62 + (i % 4 === 3 ? -0.2 : 0) - (j / h) * 0.2 + (noise((x + i) / 3, j / 4, 6) - 0.5) * 0.22); }
    if (!broken) { p.rect(x - 4, y - h - 6, w + 8, 3, C[3]); p.rect(x - 4, y - h - 6, w + 8, 1, C[4]); p.rect(x - 2, y - h - 3, w + 4, 3, C[1]); }
    p.rect(x - 3, y - 5, w + 6, 5, C[2]); p.rect(x - 3, y - 5, w + 6, 1, C[4]);
  };
  column(168, 240, 104, 15); column(214, 238, 104, 15); column(260, 238, 104, 15); column(306, 240, 62, 15, true); column(122, 242, 38, 14, true);
  // 屋根の梁と、欠けた三角破風
  for (let y = 118; y < 128; y++) for (let x = 158; x < 290 - noise(y / 2, 3, 1) * 12; x++) p.ramp(x, y, C, 0.72 - (y - 118) * 0.045 - (x - 158) / 420 + (x % 26 === 0 ? -0.2 : 0));
  for (let j = 0; j < 23; j++) {
    const x0 = 158 + j * 2.8, x1 = 290 - j * 2.8 - (j > 3 ? 8 + noise(j / 4, 1, 5) * 16 : 0);
    for (let x = x0; x < x1; x++) {
      const inner = x > x0 + 9 && j > 3 && x < x1 - 4; // 破風の内側は一段くぼんで暗い
      p.ramp(x, 117 - j, C, x < x0 + 3 ? 0.98 : inner ? 0.26 + noise(x / 5, j / 4, 4) * 0.14 : 0.62 - (x - 158) / 420);
    }
  }
  p.disc(212, 108, 5, 5, (x, y, u, v) => p.ramp(x, y, C, 0.7 - u * 0.25 - v * 0.3)); // 紋章
  // つる草
  for (const [x, y, n] of [[166, 128, 26], [196, 128, 15], [250, 128, 21], [276, 126, 30], [224, 134, 34]]) for (let i = 0; i < n; i++) p.rect(x + Math.sin(i / 3) * 2, y + i, 2, 1, i % 3 ? '#1c7c74' : '#58c090');
}

export class ReefScene {
  id = 'reef';
  constructor() {
    this.back = paintBack();
    const jelly = jellySheet(), kelp = kelpSheet(), fish = fishSheet(), r = mulberry32(21);
    this.actors = [];
    const add = (o) => this.actors.push(new Actor({ id: this.actors.length, ...o }));
    // 海藻: 奥の列から順に
    for (let i = 0; i < 26; i++) { const x = 10 + i * 18.4 + (r() - 0.5) * 9; add({ x: Math.round(x), y: Math.round(floorAt(x) + 5 + r() * 16), sheet: kelp, variant: [0, 1, 0, 2, 0][i % 5], primary: true, extra: { kind: 'kelp', z: 0 } }); }
    const pts = [];
    for (let i = 0; i < 24; i++) {
      let best, bd = -1;
      for (let k = 0; k < 40; k++) { const x = (i % 2) * 240 + 20 + r() * 200, y = 62 + r() * 148, d = Math.min(...pts.map((q) => Math.hypot(q[0] - x, q[1] - y)), 999); if (d > bd) { bd = d; best = [x, y]; } }
      pts.push(best);
      add({ x: Math.round(best[0]), y: Math.round(best[1]), sheet: jelly, variant: [0, 1, 0, 1, 2][(i >> 1) % 5], extra: { kind: 'jelly', z: 2 } });
    }
    // 小魚の群れは楕円軌道を回る
    for (let i = 0; i < 34; i++) add({ x: 240, y: 100, sheet: fish, variant: i < 16 ? 0 : i < 26 ? 1 : 2, primary: false, extra: { kind: 'fish', z: 1, o: r(), ox: (r() - 0.5) * 60, oy: (r() - 0.5) * 34 } });
    this.bub = Array.from({ length: 40 }, () => ({ x: [70, 238, 414, 300][(r() * 4) | 0] + r() * 12, y: r() * 270, s: 14 + r() * 18, r: 1 + r() * 2, p: r() * 9 }));
    this.snow = Array.from({ length: 80 }, () => ({ x: r() * W, y: r() * H, s: 0.3 + r() }));
  }
  drawBack(l, g, t) {
    l.drawImage(this.back, 0, 0);
    // 水面から差す光の筋
    for (let i = 0; i < 9; i++) {
      const x = 40 + i * 52 + Math.sin(t * 0.3 + i * 1.7) * 16, w = 9 + 7 * Math.sin(t * 0.5 + i * 2.3), sl = 0.35 + (i - 4) * -0.03;
      const gr = g.createLinearGradient(0, 0, 0, 220); gr.addColorStop(0, `rgba(150,240,240,${0.3 + 0.1 * Math.sin(t * 0.7 + i)})`); gr.addColorStop(1, 'rgba(80,180,220,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, 0); g.lineTo(x + w, 0); g.lineTo(x + w * 2.4 - 220 * sl, 220); g.lineTo(x - w * 2.4 - 220 * sl, 220); g.fill();
    }
    for (let x = 0; x < W; x += 2) { const v = Math.sin(x / 9 + t * 1.8) + Math.sin(x / 17 - t * 1.3); if (v > 0.5) { l.fillStyle = '#d8fff0'; l.fillRect(x, (2 + v) | 0, 2, 1); } }
    // 砂に映る水面のゆらぎ
    for (let x = 0; x < W; x += 1) for (const q of [6, 14, 24, 35]) { const v = Math.sin(x / 11 + t * 1.1 + q) + Math.sin(x / 7 - t * 0.8 + q * 2); if (v > 1.45) { l.fillStyle = 'rgba(200,255,230,.5)'; l.fillRect(x, (floorAt(x) + q + v * 2) | 0, 1, 1); } }
  }
  drawShadows() {}
  drawActor(l, g, a, t) {
    const k = a.kind;
    if (k === 'fish') {
      const dir = a.variant === 1 ? -1 : 1, base = a.variant / 3 + a.o * 0.16, th = (base + t * 0.035 * dir) * Math.PI * 2;
      const x = 240 + Math.cos(th) * 290 + a.ox, y = 92 + a.variant * 34 + Math.sin(th * 2) * 22 + a.oy;
      a.dir = -Math.sin(th) * dir > 0 ? 1 : -1; a.px = x; a.py = y;
      let { img } = spriteOf(a);
      // 比較モードの左半分では、魚も全員同じコマで見せる
      if (this.compare && x < 240) img = a.sheet.frames[a.variant].idle[Math.floor(t * 12) % 8][a.dir < 0 ? 'l' : 'r'];
      l.drawImage(img, Math.round(x) - img.ox, Math.round(y) - img.oy);
      return;
    }
    const { img, tag } = spriteOf(a);
    const y = a.y + this.bob(a);
    l.drawImage(img, Math.round(a.x) - img.ox, Math.round(y) - img.oy);
    if (k === 'jelly') { glow(g, a.x, y - 32, 30, GLOW[a.variant], 0.3 + tag.k * 0.34); glow(g, a.x, y - 34, 13, '#ffffff', 0.1 + tag.k * 0.22); }
  }
  // 傘を縮めた直後に浮き、開くときに沈む。脈動のコマから直接求めるので、必ずアニメと連動する
  bob(a) {
    if (a.kind !== 'jelly') return 0;
    if (a.sprite.name === 'startle') return -16 * Math.sin((a.sprite.frame + a.sprite.progress) / 10 * Math.PI);
    return Math.sin(a.sprite.phase * Math.PI * 2 - 0.6) * 5;
  }
  labelY(a) { return a.kind === 'jelly' ? 50 : a.kind === 'kelp' ? 66 : 12; }
  drawFront(l, g, t) {
    for (const s of this.snow) { l.fillStyle = 'rgba(210,250,255,.55)'; l.fillRect((s.x + Math.sin(t * s.s + s.y) * 5) | 0, ((s.y + t * 4 * s.s) % H) | 0, 1, 1); }
    for (const b of this.bub) {
      const y = H - ((b.y + t * b.s) % (H + 10)), x = b.x + Math.sin(t * 2 + b.p) * 3, r = b.r | 0;
      l.fillStyle = 'rgba(170,240,255,.75)'; l.fillRect((x - r) | 0, y | 0, 1, r); l.fillRect((x + r) | 0, y | 0, 1, r); l.fillRect((x - r + 1) | 0, (y - 1) | 0, r * 2 - 1, 1); l.fillRect((x - r + 1) | 0, (y + r) | 0, r * 2 - 1, 1);
      l.fillStyle = '#ffffff'; l.fillRect((x - r + 1) | 0, y | 0, 1, 1);
    }
  }
}
