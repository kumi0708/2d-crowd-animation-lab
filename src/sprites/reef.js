// 海底: クラゲ・海藻・小魚
import { el, cap, poly, dot, xf, keys, buildSheet } from '../raster.js';

export const JELLY_ANIMS = {
  idle: { count: 20, fps: 10, loop: true },
  startle: { count: 10, fps: 14, loop: false },
};
const JELLY = [
  { bell: ['#5a2a8c', '#9a48c4', '#e47ae0', '#ffc0f0', '#fff0ff'], in: ['#a03090', '#f070c0', '#ffd0e8'], ten: ['#7a3aa8', '#c868d8', '#ffb0f0'] },
  { bell: ['#1c4a90', '#2c84c8', '#58c8ec', '#b0f4ff', '#f0ffff'], in: ['#2070b0', '#60d0f0', '#e0ffff'], ten: ['#2860a8', '#50b0e0', '#b0f0ff'] },
  { bell: ['#7a3c3c', '#c8703c', '#ffb04c', '#ffe090', '#fffbe0'], in: ['#c05030', '#ff9050', '#ffe8b0'], ten: ['#a05040', '#f09850', '#ffd890'] },
];
// 傘の脈動: 素早く縮んで（推進）、ゆっくり開く
const PULSE = [[0, { k: 0 }], [3, { k: 0.15 }], [7, { k: 1 }], [10, { k: 0.75 }], [15, { k: 0.12 }], [18, { k: 0 }]];
export const jellyPulse = (i) => keys(PULSE, i, 20).k;

export function jellyDef(anim, i, v) {
  const c = JELLY[v];
  const n = JELLY_ANIMS[anim].count;
  const k = anim === 'idle' ? jellyPulse(i) : [0, 0.8, 1.35, 1.35, 1.1, 0.7, 1.1, 0.8, 0.4, 0.1][i];
  const p = (i / n) * Math.PI * 2;
  const W = 14.5 - k * 5, H = 13 + k * 4.5, y0 = -26; // y0 = 傘の縁の高さ
  const dome = [];
  for (let a = 0; a <= 12; a++) {
    const t = Math.PI * (1 + a / 12);
    dome.push([Math.cos(t) * W * (1 + 0.06 * Math.sin(-t * 2)), y0 + Math.sin(t) * H]);
  }
  // 縁のひだ
  for (let a = 0; a <= 8; a++) {
    const u = 1 - a / 4;
    dome.push([W * u * (1 - k * 0.05), y0 + (a % 2 ? 3.6 : 1) + (1 - u * u) * 1.5 + k * 1.5]);
  }
  const chain = (x, len, r, amp, lag, ramp, alpha) => {
    const out = [];
    const m = 7;
    let px = x, py = y0 + 1;
    for (let j = 1; j <= m; j++) {
      const q = j / m;
      const nx = x * (1 - k * 0.3) * (1 - q * 0.25) + Math.sin(p - q * 4.2 - lag) * amp * q, ny = y0 + 1 + q * len * (1 + (0.5 - k) * 0.12);
      out.push(cap(px, py, nx, ny, r * (1 - q * 0.6) + 0.35, r * (1 - q * 0.6) + 0.25, ramp, { alpha, line: false }));
      px = nx; py = ny;
    }
    return out;
  };
  return {
    size: [48, 76], origin: [24, 46 + 26], outline: null, light: [0.1, -0.85, 0.5],
    rim: { color: '#ffffff', dir: [0, -1], amount: 0.65 },
    parts: [
      ...[-10.5, -6, 6, 10.5].flatMap((x, j) => chain(x, 29 - (j % 2) * 5, 0.7, 4.5, j * 0.8, c.ten, 0.75)),
      ...[-3, 0.5, 3.6].flatMap((x, j) => chain(x, 20 + j * 2, 2.1, 3, j * 0.6 + 0.4, c.bell, 0.85)),
      poly(dome, c.bell, { alpha: 0.86 }),
      el(-W * 0.32, y0 - H * 0.42, W * 0.24, H * 0.2, c.in, { line: false, alpha: 0.95 }), el(W * 0.32, y0 - H * 0.42, W * 0.24, H * 0.2, c.in, { line: false, alpha: 0.95 }),
      el(0, y0 - H * 0.26, W * 0.26, H * 0.17, c.in, { line: false, alpha: 0.95 }),
      el(-W * 0.42, y0 - H * 0.72, W * 0.2, 1.4, ['#ffffff'], { flat: 0, line: false, rot: -0.5, alpha: 0.9 }),
    ],
    tag: { k },
  };
}

export const KELP_ANIMS = { idle: { count: 20, fps: 10, loop: true }, startle: { count: 10, fps: 14, loop: false } };
const KELP = [
  ['#0c2e3c', '#14544c', '#2a8456', '#66b858', '#c0e070'], ['#24183c', '#54285c', '#90406c', '#d06c78', '#ffb488'], ['#0a2a44', '#124c64', '#1c7c84', '#44b49c', '#a0ecc0'],
];
export function kelpDef(a, i, v) {
  const p = (i / KELP_ANIMS[a].count) * Math.PI * 2, n = 9, h = [62, 44, 54][v];
  const parts = [];
  let px = 0, py = 0;
  for (let j = 1; j <= n; j++) {
    const q = j / n;
    const x = Math.sin(p - q * 2.6) * 7.5 * q ** 1.3, y = -h * q;
    const ang = Math.atan2(y - py, x - px);
    const len = 7 * (1 - q * 0.45), side = j % 2 ? 1 : -1;
    const lx = x + Math.cos(ang + side * 0.95) * len, ly = y + Math.sin(ang + side * 0.95) * len;
    parts.push(el((x + lx) / 2, (y + ly) / 2, len * 0.72, 2.2, KELP[v], { rot: ang + side * 0.95, bias: (q - 0.5) * 0.35 }));
    parts.push(cap(px, py, x, y, 1.7 - q * 0.8, 1.6 - q * 0.8, KELP[v], { bias: (q - 0.5) * 0.35 }));
    px = x; py = y;
  }
  parts.push(el(px, py - 2, 2, 4.5, KELP[v], { bias: 0.25 }));
  return { size: [44, 76], origin: [22, 74], outline: '#04101e', light: [0.1, -0.85, 0.4], rim: { color: '#c8fff0', dir: [0, -1], amount: 0.4 }, parts };
}

export const FISH_ANIMS = { idle: { count: 8, fps: 12, loop: true }, startle: { count: 4, fps: 16, loop: false }, run: { count: 8, fps: 24, loop: true } };
const FISH = [
  ['#a03c20', '#f07828', '#ffb848', '#ffeca0'], ['#1c4a9c', '#3c88e0', '#80d0ff', '#e0f8ff'], ['#8c7420', '#e4c430', '#fff070', '#ffffd8'],
];
export function fishDef(a, i, v) {
  const n = FISH_ANIMS[a].count, w = Math.sin((i / n) * Math.PI * 2), c = FISH[v];
  return {
    size: [26, 18], origin: [13, 9], outline: '#081428', light: [0.1, -0.85, 0.5],
    parts: [
      poly([[-4, 0], [-10 + Math.abs(w), -4 + w * 1.6], [-8.5, w * 1.5], [-10 + Math.abs(w), 4 + w * 1.6]], c, { bias: -0.1 }),
      poly([[-3, -3], [1, -6.4], [3, -3]], c, { bias: -0.15 }),
      el(1, 0, 6.8, 3.9, c), ...(v === 0 ? [dot(-1.6, -4, 2, 8, '#fff4e0'), dot(3, -4, 1.4, 8, '#fff4e0')] : []),
      poly([[-1, 1], [-4, 3 + w], [1, 2.6]], c, { bias: 0.15 }), dot(4.6, -1.6, 1.8, 1.8, '#101020'), dot(4.6, -1.6, 0.8, 0.8, '#ffffff'),
    ],
  };
}
export const jellySheet = () => buildSheet(JELLY_ANIMS, 3, jellyDef);
export const kelpSheet = () => buildSheet(KELP_ANIMS, 3, kelpDef);
export const fishSheet = () => ({ ...buildSheet(FISH_ANIMS, 3, fishDef), runSpeed: 90 });
