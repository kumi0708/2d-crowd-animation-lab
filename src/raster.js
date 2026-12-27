// 手続き的ピクセルアート・ラスタライザ
// 楕円・カプセル・多角形の「パーツ」を 1px 単位で塗り、陰影ディザ・内側の線・
// リムライト・セレクティブ輪郭線まで自動でかける。画像ファイルは一切使わない。

// 4x4 Bayer 行列（-0.5〜+0.5）
export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);

const rgbCache = new Map();
export function hexToRgb(hex) {
  let c = rgbCache.get(hex);
  if (!c) {
    const n = parseInt(hex.slice(1), 16);
    rgbCache.set(hex, (c = [(n >> 16) & 255, (n >> 8) & 255, n & 255]));
  }
  return c;
}

// ---- 2x3 アフィン行列 ----
const mul = (a, b) => [
  a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
];
function inv(m) {
  const det = m[0] * m[3] - m[1] * m[2] || 1e-9;
  const a = m[3] / det, b = -m[1] / det, c = -m[2] / det, d = m[0] / det;
  return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])];
}
/** パーツ群を (px,py) を支点に回転・拡縮・移動する（関節の代わり） */
export function xf(parts, { px = 0, py = 0, rot = 0, dx = 0, dy = 0, sx = 1, sy = 1 }) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const m = mul([c * sx, s * sx, -s * sy, c * sy, px + dx, py + dy], [1, 0, 0, 1, -px, -py]);
  return parts.map((p) => ({ ...p, m: p.m ? mul(m, p.m) : m }));
}
export function xfPoint([x, y], { px = 0, py = 0, rot = 0, dx = 0, dy = 0 }) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return [px + dx + (x - px) * c - (y - py) * s, py + dy + (x - px) * s + (y - py) * c];
}

// ---- パーツの短縮記法 ----
export const el = (cx, cy, rx, ry, ramp, o) => ({ shape: 'ellipse', cx, cy, rx, ry, ramp, ...o });
export const cap = (x1, y1, x2, y2, r1, r2, ramp, o) => ({ shape: 'capsule', x1, y1, x2, y2, r1, r2, ramp, ...o });
export const poly = (pts, ramp, o) => ({ shape: 'poly', pts, ramp, ...o });
export const dot = (x, y, w, h, color, o) => ({ shape: 'rect', x, y, w, h, ramp: [color], flat: 0, line: false, ...o });

// ---- 形状判定: 内側なら疑似法線 [nx, ny] ----
function hitShape(s, x, y) {
  switch (s.shape) {
    case 'ellipse': {
      let dx = x - s.cx, dy = y - s.cy;
      if (s.rot) {
        const c = Math.cos(-s.rot), si = Math.sin(-s.rot);
        [dx, dy] = [dx * c - dy * si, dx * si + dy * c];
      }
      const u = dx / s.rx, v = dy / s.ry;
      return u * u + v * v <= 1 ? [u, v] : null;
    }
    case 'capsule': {
      const vx = s.x2 - s.x1, vy = s.y2 - s.y1;
      const t = Math.max(0, Math.min(1, ((x - s.x1) * vx + (y - s.y1) * vy) / (vx * vx + vy * vy || 1)));
      const r = s.r1 + (s.r2 - s.r1) * t;
      const px = x - (s.x1 + vx * t), py = y - (s.y1 + vy * t);
      return Math.hypot(px, py) <= r ? [px / r, py / r] : null;
    }
    case 'rect':
      if (x < s.x || y < s.y || x >= s.x + s.w || y >= s.y + s.h) return null;
      return [((x - s.x) / s.w) * 1.2 - 0.6, ((y - s.y) / s.h) * 1.2 - 0.6];
    case 'poly': {
      const p = s.pts;
      let inside = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const [xi, yi] = p[i], [xj, yj] = p[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (!inside) return null;
      if (!s.bb) {
        const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
        s.bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      }
      const [x0, y0, x1, y1] = s.bb;
      return [((x - x0) / (x1 - x0 || 1)) * 1.1 - 0.55, ((y - y0) / (y1 - y0 || 1)) * 1.3 - 0.65];
    }
  }
  return null;
}

// パーツを変換した後の外接矩形 [x0, y0, x1, y1]
function worldBox(p) {
  let b;
  if (p.shape === 'ellipse') { const r = p.rot ? Math.max(p.rx, p.ry) : 0; const rx = r || p.rx, ry = r || p.ry; b = [p.cx - rx, p.cy - ry, p.cx + rx, p.cy + ry]; }
  else if (p.shape === 'capsule') { const r = Math.max(p.r1, p.r2); b = [Math.min(p.x1, p.x2) - r, Math.min(p.y1, p.y2) - r, Math.max(p.x1, p.x2) + r, Math.max(p.y1, p.y2) + r]; }
  else if (p.shape === 'rect') b = [p.x, p.y, p.x + p.w, p.y + p.h];
  else { const xs = p.pts.map((q) => q[0]), ys = p.pts.map((q) => q[1]); b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
  if (!p.m) return b;
  const m = p.m, c = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
  const X = c.map((q) => q[0]), Y = c.map((q) => q[1]);
  return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
}

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * def = {
 *   size: [w, h], origin: [ox, oy], parts: [...]（後ろのものほど手前）,
 *   light: [x, y, z], outline: 色 | null, rim: { color, dir: [dx, dy], amount }
 * }
 * パーツの指定: ramp（暗→明）、flat（陰影なしの固定色）、alpha（半透明）、bias（明るさ補正）、line:false（内側の線を出さない）
 * mirror = true で左右反転。光源は反転させないので、左右どちら向きでも光の向きが揃う
 */
export function rasterize(def, { mirror = false, stage = 'final' } = {}) {
  const [w, h] = def.size, [ox, oy] = def.origin;
  const lv = def.light || [-0.55, -0.72, 0.42];
  const lm = Math.hypot(...lv);
  const L = [(mirror ? -1 : 1) * (lv[0] / lm), lv[1] / lm, lv[2] / lm];
  const parts = def.parts;
  const invs = parts.map((p) => (p.m ? inv(p.m) : null));
  const boxes = parts.map(worldBox); // 外接矩形で先にふるい落とす（生成が数倍速くなる）
  const N = w * h;
  const col = new Int16Array(N), part = new Int16Array(N).fill(-1);

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const wx = mirror ? -(px - ox + 0.5) : px - ox + 0.5, wy = py - oy + 0.5;
      for (let i = parts.length - 1; i >= 0; i--) {
        const b = boxes[i];
        if (wx < b[0] || wy < b[1] || wx > b[2] || wy > b[3]) continue;
        const p = parts[i], m = invs[i];
        const n = m ? hitShape(p, m[0] * wx + m[2] * wy + m[4], m[1] * wx + m[3] * wy + m[5]) : hitShape(p, wx, wy);
        if (!n) continue;
        const k = py * w + px;
        part[k] = i;
        if (p.flat !== undefined) { col[k] = p.flat; break; }
        // 疑似法線を回転後の向きに直してからライティングする
        let [nx, ny] = n;
        if (p.m) {
          const s = Math.hypot(p.m[0], p.m[1]) || 1;
          [nx, ny] = [(p.m[0] * nx + p.m[2] * ny) / s, (p.m[1] * nx + p.m[3] * ny) / s];
        }
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        let s = 0.4 + 0.6 * (nx * L[0] + ny * L[1] + nz * L[2]) + (p.bias || 0);
        s += BAYER4[(py & 3) * 4 + (px & 3)] * 0.22;
        col[k] = Math.max(0, Math.min(p.ramp.length - 1, Math.floor(s * p.ramp.length)));
        break;
      }
    }
  }

  const data = new Uint8ClampedArray(N * 4);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : part[y * w + x]);
  const rim = def.rim && hexToRgb(def.rim.color);
  const outline = def.outline === null ? null : hexToRgb(def.outline || '#140c1c');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y * w + x, i = part[k];
      let c, a = 255;
      if (i >= 0) {
        const p = parts[i];
        c = stage === 'parts' ? hexToRgb(PART_COLORS[i % PART_COLORS.length]) : hexToRgb(p.ramp[col[k]]);
        a = Math.round((p.alpha ?? 1) * 255);
        if (stage !== 'parts' && stage !== 'shade') {
          // 内側の線: 手前のパーツに接する奥のピクセルを一番暗い色にする
          if (p.flat === undefined && N4.some(([dx, dy]) => { const j = at(x + dx, y + dy); return j > i && parts[j].line !== false; })) c = hexToRgb(p.ramp[0]);
          // リムライト: 光の来る側にパーツが無い = 縁
          if (rim && stage !== 'lines' && p.norim !== true && at(x + def.rim.dir[0], y + def.rim.dir[1]) < 0) {
            const t = def.rim.amount;
            c = [c[0] + (rim[0] - c[0]) * t, c[1] + (rim[1] - c[1]) * t, c[2] + (rim[2] - c[2]) * t];
          }
        }
      } else if (outline && (stage === 'final')) {
        // セレクティブ輪郭: 隣のパーツの最暗色を混ぜる
        const nb = N4.map(([dx, dy]) => at(x + dx, y + dy)).find((j) => j >= 0 && parts[j].line !== false);
        if (nb === undefined) continue;
        const d = hexToRgb(parts[nb].ramp[0]);
        c = [0, 1, 2].map((q) => d[q] * 0.4 + outline[q] * 0.6);
        a = Math.round((parts[nb].alpha ?? 1) * 255);
      } else continue;
      data.set([c[0], c[1], c[2], a], k * 4);
    }
  }
  return { w, h, ox, oy, data };
}
const PART_COLORS = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#c77dff', '#ff9f68', '#2ec4b6', '#f72585', '#b5e48c', '#90e0ef', '#ffafcc', '#e9c46a'];

export function newCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
export function toCanvas(f) {
  const c = newCanvas(f.w, f.h);
  c.getContext('2d').putImageData(new ImageData(f.data, f.w, f.h), 0, 0);
  return Object.assign(c, { ox: f.ox, oy: f.oy });
}

// ---- キーフレーム補間: [[コマ, {値...}], ...] → i コマ目の値 ----
export function keys(table, i, count) {
  const n = table.length;
  for (let k = 0; k < n; k++) {
    const [f0, a] = table[k];
    const wrap = k === n - 1;
    const [f1raw, b] = table[(k + 1) % n];
    const f1 = wrap ? f1raw + count : f1raw;
    if (i >= f0 && i < f1) {
      let t = (i - f0) / (f1 - f0);
      t = t * t * (3 - 2 * t);
      const out = {};
      for (const q in a) out[q] = a[q] + (b[q] - a[q]) * t;
      return out;
    }
  }
  return { ...table[0][1] };
}

/** アニメ定義と描画関数からスプライトシートを作る: build(anim, i, variant) → def */
export function buildSheet(anims, variants, build) {
  const sheet = { anims, variants, frames: [], build };
  for (let v = 0; v < variants; v++) {
    sheet.frames[v] = {};
    for (const name in anims) {
      sheet.frames[v][name] = [];
      for (let i = 0; i < anims[name].count; i++) {
        const def = build(name, i, v);
        sheet.frames[v][name].push({ r: toCanvas(rasterize(def)), l: toCanvas(rasterize(def, { mirror: true })), tag: def.tag });
      }
    }
  }
  return sheet;
}
