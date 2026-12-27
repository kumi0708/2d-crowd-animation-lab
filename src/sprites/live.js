// ライブ会場: 後ろ姿の観客と、ステージの踊り手
import { el, cap, poly, dot, xf, xfPoint, buildSheet } from '../raster.js';

export const FAN_ANIMS = {
  idle: { count: 20, fps: 10, loop: true },
  startle: { count: 12, fps: 14, loop: false },
};
const HAIR = [
  ['#120e20', '#241a34', '#3c2c4e', '#62486c'], ['#26121c', '#482028', '#743834', '#a65e48'],
  ['#3a2430', '#74493c', '#b07c4c', '#e2b46c'], ['#141a34', '#26345c', '#3c5a8c', '#6c94c0'],
  ['#321430', '#66244e', '#a03c6c', '#d8709a'],
];
const SHIRT = [
  ['#141230', '#26224e', '#403a74', '#6a60a4'], ['#2a0f26', '#521c3a', '#842e50', '#c0547a'],
  ['#0f2230', '#1a4048', '#2a6864', '#4c9c8c'], ['#221c2c', '#443a4c', '#74687a', '#aca0ac'],
  ['#2a1c18', '#54362a', '#8a603c', '#c49458'],
];
const SKIN = ['#4c2636', '#8a4c4c', '#c87f68', '#f0b490'];

export function fanDef(anim, i, v) {
  const p = (i / 20) * Math.PI * 2;
  let sway, bob, aR, aL, jump = 0, both = v === 3;
  if (anim === 'idle') {
    // 2 拍で 1 往復。手先は体より少し遅れてしなる
    sway = Math.sin(p); bob = Math.abs(Math.cos(p)) * -1.6;
    aR = Math.sin(p - 0.45) * 0.62; aL = aR;
  } else {
    const k = i / 11;
    jump = -Math.abs(Math.sin(k * Math.PI * 2)) * (k < 0.5 ? 12 : 7); // 大小 2 回跳ねる
    sway = 0; bob = i < 1 || i > 10 ? 1.5 : 0; aR = 0.18; aL = 0.18; both = true;
  }
  const hair = HAIR[v], shirt = SHIRT[v];
  const T = { px: 0, py: -10, rot: sway * 0.07, dx: sway * 1.5, dy: bob + jump };
  // 肩 → 肘 → 手 → ペンライトの先端
  const arm = (side, a) => {
    const sh = [side * 7, -28], up = a * 0.55 + side * 0.28, fo = a * 1.25 + side * 0.06;
    const elb = [sh[0] + Math.sin(up) * 8, sh[1] - Math.cos(up) * 8];
    const hand = [elb[0] + Math.sin(fo) * 7.5, elb[1] - Math.cos(fo) * 7.5];
    const tip = [hand[0] + Math.sin(fo * 1.15) * 11, hand[1] - Math.cos(fo * 1.15) * 11];
    return { parts: [cap(...sh, ...elb, 2.7, 2.3, shirt), cap(...elb, ...hand, 2, 1.7, SKIN), el(...hand, 2.1, 2.1, SKIN)], hand, tip };
  };
  const R = arm(1, aR), Lf = arm(-1, aL);
  const long = v === 1 || v === 4, bun = v === 2;
  const hs = -sway * 0.8; // 髪の遅れ
  const parts = [
    ...R.parts, ...(both ? Lf.parts : [cap(-7.5, -27, -9.5, -19, 2.7, 2.2, shirt), cap(-9.5, -19, -8, -12, 2, 1.7, SKIN)]),
    cap(0, -30, 0, -34, 2.4, 2.4, SKIN, { bias: -0.2 }),
    poly([[-8, -29], [-4, -31.5], [4, -31.5], [8, -29], [7.5, -10], [8.5, 0], [-8.5, 0], [-7.5, -10]], shirt),
    el(-6.5, -28, 3, 2.8, shirt, { line: false }), el(6.5, -28, 3, 2.8, shirt, { line: false }),
    ...(v === 0 ? [poly([[-4, -25], [4, -25], [3, -18], [-3, -18]], ['#ff6ea8'], { flat: 0, line: false }), dot(-1.5, -23, 3, 3, '#ffe6f2')] : []),
    ...(v === 3 ? [dot(-8, -20, 16, 2, '#3a2c40'), dot(-8, -15, 16, 2, '#3a2c40')] : []),
    el(-6.2, -37, 1.4, 2, SKIN), el(6.2, -37, 1.4, 2, SKIN),
    ...(long ? [poly([[-6, -38], [6, -38], [7 + hs, -25], [3 + hs, -23], [-3 + hs, -23], [-7 + hs, -25]], hair)] : []),
    ...(v === 4 ? [el(-7.5 + hs, -33, 2.6, 6.5, hair, { rot: 0.15 }), el(7.5 + hs, -33, 2.6, 6.5, hair, { rot: -0.15 })] : []),
    el(0, -38, 6.4, 6.6, hair),
    ...(bun ? [el(hs, -45, 3, 2.6, hair)] : []),
    ...(v === 3 ? [poly([[-3, -44], [0, -48], [2, -44.5], [5, -46], [5, -41], [-5, -41]], hair, { line: false })] : []),
  ];
  return {
    size: [64, 82], origin: [32, 78], outline: '#0a0716', light: [0, -0.95, 0.3],
    rim: { color: '#ff9ae0', dir: [0, -1], amount: 0.6 }, parts: xf(parts, T),
    // 光る棒は個体ごとに色が違うので、座標だけ渡して描画時に描く
    tag: { sticks: [[R.hand, R.tip], ...(both ? [[Lf.hand, Lf.tip]] : [])].map((s) => s.map((q) => xfPoint(q, T))) },
  };
}

export const IDOL_ANIMS = { idle: { count: 20, fps: 10, loop: true } };
const IDOL = [
  { hair: ['#1c2a5c', '#2c58a0', '#48a0dc', '#a0e4ff'], dress: ['#1a2c6c', '#3060b8', '#68a8f0', '#d0f0ff'] },
  { hair: ['#6a1848', '#b83078', '#f468a8', '#ffc0dc'], dress: ['#701844', '#c83478', '#ff80b4', '#ffe0f0'] },
  { hair: ['#7a4414', '#c88420', '#ffc848', '#fff0a8'], dress: ['#70401c', '#cc8428', '#ffcc58', '#fff4c8'] },
];
const FSKIN = ['#a05a5c', '#e09a84', '#ffd2b4', '#fff0e0'];
export function idolDef(_anim, i, v) {
  const p = (i / 20) * Math.PI * 2, s = Math.sin(p), c = Math.cos(p), b = Math.abs(Math.sin(p * 2)) * -2;
  const { hair, dress } = IDOL[v];
  const T = { px: 0, py: -16, rot: s * 0.08, dx: s * 2, dy: b };
  const lift = Math.max(0, s) * 3, lift2 = Math.max(0, -s) * 3;
  const aL = -2.2 + c * 0.5, aR = v === 1 ? 0.5 : 2.2 + c * 0.5; // 中央はマイクを持つ
  const arm = (side, a) => {
    const x = side * 4.5, y = -25;
    const e = [x + Math.sin(a) * 6, y + Math.cos(a) * 6], h = v === 1 && side === 1 ? [3, -28] : [e[0] + Math.sin(a * 1.25) * 6, e[1] + Math.cos(a * 1.25) * 6];
    return [cap(x, y, ...e, 1.7, 1.5, FSKIN), cap(...e, ...h, 1.5, 1.3, FSKIN), el(...h, 1.5, 1.5, FSKIN)];
  };
  const tail = (side) => [
    cap(side * 6, -37, side * (10 + b * 0.4) - s * 2, -30, 2.4, 2.6, hair), cap(side * (10 + b * 0.4) - s * 2, -30, side * 11 - s * 5, -20 - b, 2.6, 0.9, hair),
  ];
  return {
    size: [56, 60], origin: [28, 56], outline: '#180a2c', light: [0.1, -0.8, 0.55], rim: { color: '#ffffff', dir: [0, -1], amount: 0.6 },
    parts: [
      cap(-2.5 + s, -14, -3, -1.5 - lift, 1.9, 1.4, FSKIN), cap(2.5 + s, -14, 3, -1.5 - lift2, 1.9, 1.4, FSKIN),
      el(-3.4, -1.2 - lift, 2.4, 1.5, dress), el(3.4, -1.2 - lift2, 2.4, 1.5, dress),
      ...xf([
        ...tail(-1), ...tail(1),
        poly([[-3.5, -21], [3.5, -21], [9 - s * 2, -12], [4, -10.5], [0, -12], [-4, -10.5], [-9 - s * 2, -12]], dress),
        poly([[-4.5, -27], [4.5, -27], [3.2, -20], [-3.2, -20]], dress, { bias: 0.08 }), dot(-0.8, -26, 1.8, 1.8, '#ffffff'),
        ...arm(-1, aL * -1 * -1), ...arm(1, aR),
        ...(v === 1 ? [dot(2, -31, 2, 3, '#30304a')] : []),
        el(0, -34, 5.6, 5.4, FSKIN),
        poly([[-6, -33], [-6.4, -38], [-3, -41], [3, -41], [6.4, -38], [6, -33], [4.4, -36], [1.5, -35.6], [-1, -37], [-4, -35.4]], hair, { bias: 0.1 }),
        dot(-3.2, -34.4, 1.6, 2.4, '#2a1838'), dot(1.8, -34.4, 1.6, 2.4, '#2a1838'), dot(-3.2, -34.4, 0.8, 0.8, '#ffffff'), dot(1.8, -34.4, 0.8, 0.8, '#ffffff'),
        dot(-0.8, -31, 1.8, 1, '#c83c50'), dot(-4.6, -32.2, 1.6, 0.9, '#ff9a90'), dot(3.2, -32.2, 1.6, 0.9, '#ff9a90'),
      ], T),
    ],
  };
}
export const fanSheet = () => buildSheet(FAN_ANIMS, 5, fanDef);
export const idolSheet = () => buildSheet(IDOL_ANIMS, 3, idolDef);
