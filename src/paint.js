// 背景を 1px ずつ描くための小さな画材箱
import { BAYER4, hexToRgb, newCanvas } from './raster.js';
import { hash2 } from './rng.js';

export const W = 480, H = 270;
const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const bayer = (x, y) => BAYER4[(y & 3) * 4 + (x & 3)];

export function noise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash2(xi, yi, s), hash2(xi + 1, yi, s), a), lerp(hash2(xi, yi + 1, s), hash2(xi + 1, yi + 1, s), a), b);
}
export const fbm = (x, y, s = 0) => noise(x, y, s) * 0.5 + noise(x * 2.1, y * 2.1, s + 1) * 0.28 + noise(x * 4.3, y * 4.3, s + 2) * 0.15 + noise(x * 8.7, y * 8.7, s + 3) * 0.07;

export class Painter {
  constructor(w = W, h = H) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  set(x, y, hex, a = 1) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const c = typeof hex === 'string' ? hexToRgb(hex) : hex, k = (y * this.w + x) * 4, d = this.d;
    if (a >= 1) { d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255; return; }
    d[k] = lerp(d[k], c[0], a); d[k + 1] = lerp(d[k + 1], c[1], a); d[k + 2] = lerp(d[k + 2], c[2], a);
    d[k + 3] = Math.max(d[k + 3], a * 255);
  }
  // ramp の t(0〜1) の色をディザで置く
  ramp(x, y, ramp, t, dither = 1) {
    const n = ramp.length;
    this.set(x, y, ramp[clamp(Math.floor(t * n + bayer(x | 0, y | 0) * dither), 0, n - 1)]);
  }
  rect(x, y, w, h, c, a) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, a); }
  shadeRect(x, y, w, h, f) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) f(x + i, y + j, i / w, j / h); }
  disc(cx, cy, rx, ry, f) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
      if (u * u + v * v <= 1) (typeof f === 'function' ? f(x, y, u, v) : this.set(x, y, f));
    }
  }
  line(x0, y0, x1, y1, c, a) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.set(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), c, a);
  }
  // 葉のかたまりを奥（暗）から手前（明）へ重ねて樹冠を作る
  foliage(cx, cy, rx, ry, ramp, seed, light = [-0.7, -0.6]) {
    const n = Math.floor(rx * ry * 0.42);
    for (let pass = 0; pass < 4; pass++) for (let i = 0; i < n; i++) {
      const a = hash2(i, pass, seed) * Math.PI * 2, r = Math.sqrt(hash2(i, pass + 9, seed));
      const u = Math.cos(a) * r, v = Math.sin(a) * r;
      const l = u * light[0] + v * light[1];
      if (l < pass * 0.36 - 0.75) continue;
      const x = cx + u * rx, y = cy + v * ry, s = 1.6 + hash2(i, 3, seed) * 1.6 - pass * 0.25;
      this.disc(x, y, s * 1.25, s, ramp[Math.min(pass + (hash2(i, 5, seed + pass) > 0.8 ? 1 : 0), ramp.length - 1)]);
    }
  }
  canvas() {
    const c = newCanvas(this.w, this.h);
    c.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0);
    return c;
  }
}

// 発光用の柔らかい円（加算合成で使う）
const glowCache = new Map();
export function glowSprite(hex, r) {
  const key = hex + r;
  if (!glowCache.has(key)) {
    const c = newCanvas(r * 2, r * 2), x = c.getContext('2d'), [R, G, B] = hexToRgb(hex);
    const g = x.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, `rgba(${R},${G},${B},1)`); g.addColorStop(0.3, `rgba(${R},${G},${B},.42)`); g.addColorStop(1, `rgba(${R},${G},${B},0)`);
    x.fillStyle = g; x.fillRect(0, 0, r * 2, r * 2);
    glowCache.set(key, c);
  }
  return glowCache.get(key);
}
export function glow(g, x, y, r, hex, a = 1) {
  g.globalAlpha = a;
  g.drawImage(glowSprite(hex, r), x - r, y - r);
  g.globalAlpha = 1;
}
export function pline(l, x0, y0, x1, y1, w = 1) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) l.fillRect(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), w, w);
}
export const spriteOf = (a) => {
  const f = a.sheet.frames[a.variant][a.sprite.name][a.sprite.frame];
  return { img: a.dir < 0 ? f.l : f.r, tag: f.tag };
};
