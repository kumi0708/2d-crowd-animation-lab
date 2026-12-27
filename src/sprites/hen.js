// 鶏とひよこ（右向きで定義。左向きは光源を保ったまま反転）
import { el, cap, poly, dot, xf, xfPoint, keys, buildSheet } from '../raster.js';

const PAL = [
  { // 白
    body: ['#7a5070', '#b98790', '#e6bfa6', '#fbe6c8', '#fffaf0'],
    wing: ['#6a4468', '#a5768a', '#d6a898', '#f2d3b4', '#fff0da'],
    tail: ['#5c3c60', '#94687f', '#c89890', '#ecc8aa'],
    neck: ['#7a5070', '#c0908f', '#eccaad', '#fff0d8', '#ffffff'],
  },
  { // 赤茶
    body: ['#3c1a2a', '#6e2f2a', '#a8512c', '#d98440', '#f6be72'],
    wing: ['#34162a', '#5c2628', '#8f4028', '#c26c34', '#e8a258'],
    tail: ['#1a1430', '#2a2a4c', '#36506a', '#5a8c8c'],
    neck: ['#5a2620', '#a04c22', '#d98630', '#f8bc54', '#ffe49a'],
  },
  { // 黒
    body: ['#171326', '#2a2440', '#443c5e', '#6f6488', '#b096a6'],
    wing: ['#120f20', '#221d36', '#383352', '#5c567c', '#9486a0'],
    tail: ['#0f1424', '#17303c', '#23565a', '#4a9484'],
    neck: ['#1c162c', '#3a2c48', '#6a4a5a', '#b07a62', '#e8b48a'],
  },
];
const RED = ['#6e1230', '#b41f38', '#ea4242', '#ff8464'];
const BEAK = ['#a3501e', '#e89030', '#ffd062'];
const LEG = ['#94481e', '#dd8a30', '#ffc258'];
const LEG_B = ['#6a3226', '#a05c2a', '#c8863c'];

export const HEN_ANIMS = {
  idle: { count: 20, fps: 10, loop: true },
  walk: { count: 8, fps: 12, loop: true },
  startle: { count: 9, fps: 14, loop: false },
  run: { count: 6, fps: 18, loop: true },
};
export const HEN_STRIDE = 12; // 接地している半周期で足が後ろへ動く距離(px)
export const HEN_WALK_SPEED = HEN_STRIDE / (4 / 12); // = 36px/s。これ以外の速さだと足が滑る

const STAND = { hx: 9, hy: -27, hr: 0, br: 0, by: 0, tr: 0, w: 0, bk: 0 };
const IDLE = [
  [0, STAND],
  [2, { ...STAND, hx: 8, hy: -28, hr: -0.18 }],
  [4, { ...STAND, hx: 13, hy: -20, hr: 0.35, br: 0.16, tr: 0.1 }],
  [6, { ...STAND, hx: 17, hy: -5, hr: 0.95, br: 0.4, by: 1, tr: 0.15 }],
  [7, { ...STAND, hx: 16.5, hy: -9, hr: 0.8, br: 0.36, by: 1, tr: 0.2, bk: 1 }],
  [8, { ...STAND, hx: 17, hy: -5, hr: 0.95, br: 0.4, by: 1, tr: 0.15 }],
  [10, { ...STAND, hx: 16, hy: -10, hr: 0.75, br: 0.34, by: 1, tr: 0.2, bk: 1 }],
  [11, { ...STAND, hx: 17, hy: -5, hr: 0.95, br: 0.4, by: 1, tr: 0.15 }],
  [14, { ...STAND, hx: 12, hy: -22, hr: 0.1, br: 0.1 }],
  [16, { ...STAND, hx: 8, hy: -28.5, hr: -0.25, br: -0.05, w: 0.18, tr: -0.1 }],
  [18, { ...STAND, hy: -27.5, w: 0.05 }],
];

// 足の軌道: 前半は接地して等速で後ろへ、後半は持ち上げて前へ戻す
export function footPath(phase, stride, lift) {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.5) return [stride / 2 - stride * (p / 0.5), 0];
  const q = (p - 0.5) / 0.5;
  return [-stride / 2 + stride * q, -Math.sin(q * Math.PI) * lift];
}

function henPose(anim, i) {
  const base = { footN: [1.5, 0], footF: [4.5, 0], lift: 0, wingUp: 0, eye: 1 };
  if (anim === 'idle') return { ...base, ...keys(IDLE, i, 20), eye: i === 17 ? 0 : 1 };
  if (anim === 'walk') {
    const p = i / 8;
    // 鳥の歩行の特徴: 頭は 1 歩ごとに「止まる → 前へ突き出す」を繰り返す
    const step = (p * 2) % 1, thrust = step < 0.5 ? 2 - step * 6 : -1 + (step - 0.5) * 6;
    return { ...base, ...STAND, hx: 10 + thrust, hy: -26 - Math.sin(p * Math.PI * 4) * 0.7, by: Math.sin(p * Math.PI * 4) * 0.8, tr: Math.sin(p * Math.PI * 4) * 0.08,
      footN: footPath(p, HEN_STRIDE, 4), footF: footPath(p + 0.5, HEN_STRIDE, 4).map((v, k) => v + (k ? 0 : 2)) };
  }
  if (anim === 'run') {
    const p = i / 6, s = Math.sin(p * Math.PI * 4);
    return { ...base, ...STAND, hx: 15, hy: -23 + s * 0.8, hr: 0.1, br: 0.18, by: s * 1.4 - 1, tr: 0.25, w: 0.75, wingUp: Math.sin(p * Math.PI * 2) * 0.35 + 0.15, bk: 1,
      footN: footPath(p, 17, 7), footF: footPath(p + 0.5, 17, 7).map((v, k) => v + (k ? 0 : 2)) };
  }
  // startle: 縮む → 羽ばたいて跳ぶ → 着地
  const jump = [0, 0, -5, -11, -14, -13, -8, -2, 0][i];
  const flap = [0, 0.2, 0.9, -0.5, 0.9, -0.5, 0.8, 0.3, 0][i];
  const open = [0, 0.4, 1, 1, 1, 1, 1, 0.7, 0.3][i];
  const sq = [2, 2, -1, 0, 0, 0, 0, 1.5, 1][i];
  const tuck = jump < -3 ? 1 : 0;
  return { ...base, ...STAND, hx: 9, hy: -28 + sq, hr: -0.3, br: -0.15, by: sq, tr: -0.3, w: open, wingUp: flap, bk: i > 0 ? 1 : 0, lift: jump,
    footN: [tuck ? 3 : 1.5, tuck ? -2 : 0], footF: [tuck ? 6 : 4.5, tuck ? -3 : 0] };
}

export function henDef(anim, i, v) {
  const c = PAL[v], q = henPose(anim, i);
  const body = { px: 2, py: -9, rot: q.br, dy: q.by };
  const hipN = xfPoint([1, -9], body), hipF = xfPoint([4, -9], body);
  const leg = (hip, f, ramp) => {
    const knee = [(hip[0] + f[0]) / 2 - 1.2, (hip[1] + f[1]) / 2];
    return [
      cap(...hip, ...knee, 1, 0.8, ramp), cap(...knee, f[0], f[1] - 0.8, 0.8, 0.7, ramp),
      cap(f[0] - 1.5, f[1] - 0.6, f[0] + 3, f[1] - 0.6, 0.6, 0.5, ramp),
    ];
  };
  const wingPts = [[-9, -1], [-4, -5], [4, -4], [6, 0], [1, 3.5], [-6, 3.5], [-11, 2]];
  // 翼は「たたむ ↔ 広げる」を回転と拡大で表す
  const wing = (dx, dim) => xf([
    poly([[3, -3], [6, 0], [2, 4], [-8, 5 + q.w * 3], [-14 - q.w * 5, 3 + q.w * 2], [-8, -2]], c.wing, { bias: dim }),
    poly(wingPts, c.wing, { bias: dim + 0.12, line: q.w > 0.3 }),
  ], { px: 4, py: -1, rot: 0.12 + q.w * (0.55 - q.wingUp * 1.7) * 1.1, dx: -2 + dx, dy: -13 });
  const torso = [
    ...xf([
      poly([[-5, -12], [-8, -21], [-13, -27], [-12, -21], [-18, -24], [-15.5, -18], [-19, -18], [-13, -11], [-7, -8]], c.tail),
      poly([[-6, -13], [-10, -21], [-11, -15], [-16, -17], [-11, -10]], c.tail, { bias: 0.22, line: false }),
    ], { px: -7, py: -13, rot: q.tr }),
    ...(q.w > 0.3 ? wing(4, -0.2) : []),
    el(-1.5, -12.5, 10, 7.6, c.body, { rot: -0.12 }),
    el(5, -13.5, 6.4, 7.2, c.body, { line: false }),
    el(-3, -7.5, 6, 3, c.body, { bias: -0.15, line: false }),
  ];
  const chest = xfPoint([6.5, -16], body);
  const H = { px: 0, py: 0, rot: q.hr, dx: q.hx, dy: q.hy };
  const nb = xfPoint([-0.6, 1.5], H);
  // 首は 2 次ベジェ曲線に沿った短いカプセルの鎖。継ぎ目が目立たないよう細かく割る
  const mid = [(chest[0] + nb[0]) / 2 + 1.6, (chest[1] + nb[1]) / 2 - 0.6];
  const neckAt = (t) => [0, 1].map((k) => (1 - t) ** 2 * chest[k] + 2 * t * (1 - t) * mid[k] + t * t * nb[k]);
  const neck = Array.from({ length: 7 }, (_, j) => cap(...neckAt(j / 7), ...neckAt((j + 1) / 7), 5.1 - j * 0.28, 5.1 - (j + 1) * 0.28, c.neck, { line: false }));
  const head = xf([
    el(-1.8, -4.1, 1.7, 1.9, RED), el(0.6, -4.9, 1.8, 2.3, RED), el(2.7, -3.9, 1.4, 1.7, RED),
    el(0.4, 0, 3.7, 3.4, c.neck),
    poly(q.bk > 0.5 ? [[3.2, -1.4], [7.6, -0.4], [3.4, 0.5]] : [[3.2, -1.3], [7.6, 0.6], [3.2, 1.6]], BEAK),
    ...(q.bk > 0.5 ? [poly([[3, 0.6], [6.4, 1.9], [3, 2.2]], BEAK, { bias: -0.2 })] : []),
    el(2.6, 3.4, 1.3, 2, RED), el(1.4, 0.9, 1.5, 1.2, ['#e85a4a'], { flat: 0, line: false }),
    q.eye ? dot(1.2, -1.6, 1.7, 1.8, '#1a0f1e') : dot(1, -0.8, 2, 0.9, '#5a3040'),
    ...(q.eye ? [dot(1.2, -1.6, 0.8, 0.8, '#ffffff')] : []),
  ], H);
  return {
    size: [56, 56], origin: [26, 52], outline: '#1c0f24', light: [-0.6, -0.7, 0.45],
    rim: { color: '#ffd890', dir: [-1, 0], amount: 0.55 },
    parts: xf([
      ...leg(hipF, q.footF, LEG_B),
      ...xf(torso, body),
      ...leg(hipN, q.footN, LEG),
      ...xf([el(0, -10, 4, 3.6, c.body, { line: false, bias: -0.05 })], body),
      ...neck,
      ...xf(wing(0, 0), body),
      ...head,
    ], { dy: q.lift }),
  };
}

export const CHICK_ANIMS = {
  idle: { count: 20, fps: 10, loop: true },
  walk: { count: 8, fps: 16, loop: true },
  startle: { count: 7, fps: 14, loop: false },
  run: { count: 6, fps: 20, loop: true },
};
export const CHICK_WALK_SPEED = 6 / (4 / 16);
const CY = ['#a8602c', '#e0a038', '#ffd450', '#fff09a'];
export function chickDef(anim, i) {
  let bob = 0, peck = 0, wing = 0, up = 0, fa = [0, 0], fb = [2.5, 0];
  if (anim === 'idle') {
    peck = [0, 0, 0, 0.3, 1, 0.6, 1, 0.4, 0, 0, 0, 0, 0, 0, 0, 0, 0.3, 1, 0.3, 0][i];
    bob = i > 9 && i < 15 ? (i % 2) : 0; wing = i > 9 && i < 15 ? (i % 2) : 0;
  } else if (anim === 'startle') { up = [0, -3, -6, -7, -5, -2, 0][i]; wing = i % 2; }
  else {
    const n = CHICK_ANIMS[anim].count, st = anim === 'run' ? 8 : 6;
    fa = footPath(i / n, st, 2); fb = footPath(i / n + 0.5, st, 2); fb[0] += 1;
    bob = Math.round(Math.sin((i / n) * Math.PI * 4) * 0.8); wing = anim === 'run' ? i % 2 : 0;
  }
  const hd = { px: 2, py: -7, rot: peck * 0.9, dx: peck * 3, dy: peck * 4.5 + bob };
  return {
    size: [28, 28], origin: [13, 25], outline: '#3a1a1e', light: [-0.6, -0.7, 0.45], rim: { color: '#fff4c0', dir: [-1, 0], amount: 0.5 },
    parts: xf([
      cap(fa[0], -3, fa[0], fa[1] - 0.5, 0.6, 0.6, LEG), cap(fb[0], -3, fb[0], fb[1] - 0.5, 0.6, 0.6, LEG_B),
      el(-0.5, -5.5 + bob * 0.5, 5, 4, CY), el(-5, -7, 1.6, 1.2, CY),
      el(-1.5, -5.5 - wing * 1.2, 2.8, 1.9, CY, { rot: wing * 0.6, bias: -0.12 }),
      ...xf([el(3, -10.5, 3.7, 3.5, CY), poly([[6, -11.2], [9, -9.8], [6, -9]], BEAK), dot(4, -11.6, 1.3, 1.5, '#201020')], hd),
    ], { dy: up }),
  };
}
export const henSheet = () => ({ ...buildSheet(HEN_ANIMS, 3, henDef), walkSpeed: HEN_WALK_SPEED, runSpeed: 74 });
export const chickSheet = () => ({ ...buildSheet(CHICK_ANIMS, 1, chickDef), walkSpeed: CHICK_WALK_SPEED, runSpeed: 60 });
