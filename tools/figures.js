// README 用の解説図。グラフはすべて src/ の実コードを走らせた実測値から描く
import { CrowdSprite, START, defaultConfig, orderParameter } from '../src/loop-sprite.js';
import { actorRng } from '../src/rng.js';
import { rasterize, toCanvas } from '../src/raster.js';
import { henDef, henSheet, HEN_ANIMS, HEN_STRIDE, HEN_WALK_SPEED, footPath } from '../src/sprites/hen.js';
import { fanSheet } from '../src/sprites/live.js';
import { jellySheet } from '../src/sprites/reef.js';
import { pline } from '../src/paint.js';

const en = new URLSearchParams(location.search).get('lang') === 'en';
const J = (ja, e) => (en ? e : ja);
const C = { bg: '#14101f', cell: '#1f1936', cell2: '#261f42', grid: '#3a3160', dim: '#a89ed0', txt: '#f0ecff', same: '#ff7a6b', random: '#6bf0b0', wave: '#6bb8ff', gold: '#ffd27a' };
await document.fonts.load('20px DotGothic16', '読込あAz09');
const DT = 1 / 60;

function fig(name, w, h, title) {
  const f = document.createElement('figure'), c = document.createElement('canvas');
  f.dataset.name = name; c.width = w; c.height = h; f.append(c); document.body.append(f);
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = C.bg; x.fillRect(0, 0, w, h);
  text(x, title, 20, 28, C.txt, 21, 'left');
  return x;
}
function text(x, s, px, py, color = C.dim, size = 15, align = 'center') {
  x.font = `${size}px DotGothic16, "Hiragino Kaku Gothic ProN", monospace`; x.textAlign = align; x.textBaseline = 'middle'; x.fillStyle = color; x.fillText(s, px, py);
}
const box = (x, a, b, w, h, c = C.cell) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
const spr = (x, img, px, py, s) => x.drawImage(img, px - img.ox * s, py - img.oy * s, img.width * s, img.height * s);
const anims = HEN_ANIMS;
const crowd = (n, over = {}, clock = { time: 0 }, dx = 24, seed = 1) => { const cfg = { ...defaultConfig(), ...over }; return Array.from({ length: n }, (_, i) => { const s = new CrowdSprite(anims, { cfg, rng: actorRng(seed, i), getX: () => i * dx, clock }); s.loop('idle'); return s; }); };
const R = (c) => orderParameter(c.map((s) => s.phase)).r;
const hen = henSheet(), fan = fanSheet(), jelly = jellySheet();
const H = hen.frames[0].idle.map((f) => f.r);

// 1. 20 コマのループ
{
  const x = fig('loop-frames', 1180, 430, J('待機ループは 20 コマ・10fps = 2 秒（すべてコードで生成）', 'The idle loop: 20 frames at 10 fps = 2 seconds (all generated in code)'));
  for (let i = 0; i < 20; i++) { const a = 20 + (i % 10) * 114, b = 56 + Math.floor(i / 10) * 184; box(x, a, b, 110, 176, i % 2 ? C.cell : C.cell2); spr(x, H[i], a + 48, b + 140, 2.5 - 0.5); text(x, String(i), a + 55, b + 160, C.gold, 17); }
}
// 2. 開始位置: 同じ / ランダム
{
  const x = fig('start-frames', 1180, 500, J('違いは「どのコマから始めるか」だけ', 'The only difference is which frame each one starts on'));
  const rnd = crowd(8, {}, undefined, 24, 3);
  [[J('play() だけ → 全員コマ 0', 'play() only → everyone at frame 0'), C.same, () => ({ frame: 0, progress: 0 })], [J('play() の直後に乱数で位置を設定', 'Set a random position right after play()'), C.random, (i) => rnd[i]]].forEach(([t, c, f], r) => {
    const y = 56 + r * 220; text(x, t, 20, y + 12, c, 18, 'left');
    for (let i = 0; i < 8; i++) { const s = f(i), a = 20 + i * 143; box(x, a, y + 30, 137, 178); spr(x, H[s.frame], a + 60, y + 142, 2); text(x, `${s.frame} + ${s.progress.toFixed(2)}`, a + 68, y + 162, c, 16); box(x, a + 12, y + 182, 113, 10, C.grid); box(x, a + 12, y + 182, 113 * s.progress, 10, c); }
  });
  text(x, J('数字 = コマ番号 + コマの途中の進み具合', 'Number = frame + progress inside the frame'), 1160, 28, C.dim, 15, 'right');
}
// 3. 進行度も乱数にする理由
{
  const x = fig('progress', 1180, 420, J('コマの途中も乱数にする理由: 1 tick に絵が切り替わった数（600 体・60tick 実測）', 'Why progress matters: sprites that changed frame per tick (600 sprites, 60 ticks, measured)'));
  [[false, J('コマ番号だけ乱数 → 6 tick に 1 回、全員が同時に切り替わる', 'Random frame only → everybody flips together every 6th tick'), C.same], [true, J('コマ番号＋進行度 → 毎 tick 約 100 体ずつに分散', 'Frame + progress → about 100 flips on every tick'), C.random]].forEach(([rp, t, c], r) => {
    const y = 58 + r * 178, cr = crowd(600, { randomProgress: rp }); text(x, t, 20, y + 10, c, 17, 'left'); box(x, 60, y + 28, 1100, 130);
    let max = 0;
    for (let k = 0; k < 60; k++) { cr.forEach((s) => s.update(DT)); const n = cr.filter((s) => s.switched).length; max = Math.max(max, n); x.fillStyle = c; const h = (n / 600) * 122; x.fillRect(63 + k * 18.25, y + 156 - h, 14, h); }
    text(x, '600', 52, y + 36, C.dim, 13, 'right'); text(x, '0', 52, y + 154, C.dim, 13, 'right'); text(x, `max ${max}`, 1150, y + 10, C.gold, 15, 'right');
  });
}
// 折れ線グラフ
function chart(x, a, b, w, h, secs, series, marks = []) {
  box(x, a, b, w, h); x.strokeStyle = C.grid; x.lineWidth = 1;
  for (const v of [0, 0.5, 1]) { const y = b + 10 + (1 - v) * (h - 20); x.beginPath(); x.moveTo(a, y); x.lineTo(a + w, y); x.stroke(); text(x, String(v), a - 8, y, C.dim, 13, 'right'); }
  for (let s = 0; s <= secs; s += secs > 15 ? 5 : 1) text(x, `${s}${J('秒', 's')}`, a + (s / secs) * w, b + h + 14, C.dim, 13);
  for (const [s, t] of marks) { x.strokeStyle = C.gold; x.setLineDash([5, 5]); x.beginPath(); x.moveTo(a + (s / secs) * w, b); x.lineTo(a + (s / secs) * w, b + h); x.stroke(); x.setLineDash([]); text(x, t, a + (s / secs) * w + 8, b + h / 2, C.gold, 14, 'left'); }
  for (const [d, c, label, ly] of series) { x.strokeStyle = c; x.lineWidth = 3; x.beginPath(); d.forEach((v, i) => { const X = a + (i / (d.length - 1)) * w, Y = b + 10 + (1 - v) * (h - 20); i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke(); text(x, label, a + w - 12, b + ly, c, 15, 'right'); }
}
// 4. 速度のばらつきだけでは足りない
{
  const x = fig('spread', 1180, 330, J('速度のばらつき ±10% だけに頼ると、最初の数秒は揃ったまま（300 体の同期度 R・実測）', 'Speed spread alone (±10%) leaves the first seconds in sync (sync R of 300 sprites, measured)'));
  const run = (o) => { const c = crowd(300, o), d = []; for (let t = 0; t <= 900; t++) { if (t % 6 === 0) d.push(R(c)); c.forEach((s) => s.update(DT)); } return d; };
  chart(x, 50, 56, 1110, 230, 15, [[run({ start: START.SAME, spread: 0.1 }), C.same, J('コマ 0 から + 速度 ±10%', 'Frame 0 + speed ±10%'), 30], [run({ spread: 0.1 }), C.random, J('ランダム開始 + 速度 ±10%', 'Random start + speed ±10%'), 128]]);
}
// 5. 振り直し
{
  const x = fig('reroll', 1180, 330, J('全員を同時に驚かせた後の同期度 R（300 体・実測）', 'Sync R after startling everyone at once (300 sprites, measured)'));
  const run = (reroll) => { const c = crowd(300, { reroll }), d = []; for (let t = 0; t <= 480; t++) { if (t === 180) c.forEach((s) => s.once('startle')); c.forEach((s) => { s.update(DT); if (s.name === 'startle' && s.finished) s.loop('idle'); }); if (t % 4 === 0) d.push(t >= 180 && c[0].name === 'startle' ? 1 : R(c)); } return d; };
  chart(x, 50, 56, 1110, 230, 8, [[run(false), C.same, J('最初の 1 回だけ乱数 → 揃ってしまう', 'Randomized once → locked together'), 30], [run(true), C.random, J('ループに戻るたび振り直す', 'Re-rolled on every loop start'), 178]], [[3, J('← 全員ジャンプ（揃って正しい）', '← everyone jumps (in sync on purpose)')]]);
}
// 6. ウェーブ
{
  const x = fig('wave', 1180, 560, J('ウェーブ: 位相 = 時計から求めたループ数 − x ÷ 波長（216px）', 'Wave: phase = loops on the shared clock − x ÷ wavelength (216px)'));
  for (let r = 0; r < 4; r++) {
    const y = 56 + r * 124, clock = { time: 2 + r * 0.5 }, c = crowd(19, { start: START.WAVE }, clock, 24); box(x, 20, y, 1140, 118, r % 2 ? C.cell : C.cell2);
    x.save(); x.beginPath(); x.rect(20, y, 1140, 118); x.clip();
    c.forEach((s, i) => { const f = fan.frames[i % 5].idle[s.frame], px = 116 + i * 55, py = y + 176; spr(x, f.r, px, py, 2); for (const [h, e] of f.tag.sticks) { x.fillStyle = C.wave; pline(x, px + h[0] * 2, py + h[1] * 2, px + e[0] * 2, py + e[1] * 2, 5); x.fillStyle = '#fff'; pline(x, px + h[0] * 2 + 1, py + h[1] * 2, px + e[0] * 2 + 1, py + e[1] * 2, 2); } });
    x.restore(); text(x, `+${(r * 0.5).toFixed(1)}${J('秒', 's')}`, 30, y + 16, C.gold, 16, 'left');
    const crest = 116 + (((clock.time * 0.5 - 0.3) % 1 + 1) % 1) * 9 * 55; for (const k of [crest, crest + 9 * 55]) if (k < 1130) { x.fillStyle = C.gold; x.beginPath(); x.moveTo(k - 8, y + 4); x.lineTo(k + 8, y + 4); x.lineTo(k, y + 15); x.fill(); }
  }
}
// 7. 足滑り
{
  const x = fig('foot-slip', 1180, 470, J('歩行に速度のばらつきを入れると足が滑る（接地中の足が地面のどこにあるか）', 'Speed spread on a walk makes feet slide (where the planted foot sits on the ground)'));
  [[1, J('コマの速さ = 移動の速さ → 足跡は 1 点に固まる', 'Animation speed = movement speed → each footprint is a single spot'), C.random], [0.7, J('コマだけ 0.7 倍 → 接地した足が前へ引きずられる', 'Animation at ×0.7 only → the planted foot is dragged forward'), C.same]].forEach(([k, t, c], r) => {
    const y = 58 + r * 204, S = 2.6; text(x, t, 20, y + 10, c, 17, 'left'); box(x, 20, y + 26, 1140, 168); box(x, 20, y + 158, 1140, 36, '#5c4438');
    const marks = [];
    for (let tk = 0; tk < 620; tk++) { const ph = (tk * DT * 12 * k) / 8, bx = 60 + tk * DT * HEN_WALK_SPEED; for (const o of [0, 0.5]) { const [fx, fy] = footPath(ph + o, HEN_STRIDE, 4); if (fy === 0) marks.push([bx + fx, o]); } }
    for (const [m, o] of marks) { x.fillStyle = o ? '#ffb86b' : c; x.globalAlpha = 0.5; x.fillRect(20 + m * S, y + 166 + (o ? 12 : 0), 5, 7); } x.globalAlpha = 1;
    for (let i = 0; i < 7; i++) { const tk = i * 92, f = Math.floor(tk * DT * 12 * k) % 8; spr(x, hen.frames[0].walk[f].r, 20 + (60 + tk * DT * HEN_WALK_SPEED) * S, y + 162, 2); }
  });
}
// 8. ラスタライズの工程
{
  const x = fig('raster', 1180, 400, J('ピクセルアートの作り方: 楕円・カプセル・多角形 → 完成', 'How the pixel art is made: ellipses, capsules, polygons → finished sprite'));
  [['parts', J('① パーツ', '1. Parts')], ['shade', J('② 陰影＋ディザ', '2. Shading + dither')], ['lines', J('③ 内側の線', '3. Inner lines')], ['rim', J('④ 夕日のリムライト', '4. Sunset rim light')], ['final', J('⑤ 輪郭線', '5. Outline')]].forEach(([st, t], i) => { const a = 20 + i * 229; box(x, a, 56, 223, 320, i % 2 ? C.cell : C.cell2); const f = rasterize(henDef('idle', 0, 1), { stage: st }); const img = toCanvas(f); x.drawImage(img, 3, 14, 46, 42, a + 10, 90, 46 * 4.4, 42 * 4.4); text(x, t, a + 111, 350, C.txt, 17); });
}
// 9. ワンショットとクラゲ・観客のコマ
{
  const x = fig('sprites', 1180, 620, J('その他のコマ（抜粋）', 'More frames (excerpt)'));
  const rows = [[hen.frames[1].startle.map((f) => f.r), J('驚く: ワンショット。必ずコマ 0 から', 'Startle: one-shot, always from frame 0'), 9, 2, 44], [jelly.frames[0].idle.filter((_, i) => i % 2 === 0).map((f) => f.r), J('クラゲの脈動: 素早く縮んで、ゆっくり開く', 'Jellyfish pulse: contract fast, open slowly'), 10, 2, 68], [fan.frames[1].idle.filter((_, i) => i % 2 === 0), J('観客: 手先は体より遅れてしなる', 'Audience: the hand lags behind the body'), 10, 2, 76]];
  let y = 50;
  rows.forEach(([fr, t, n, s], r) => { const h = [160, 176, 200][r]; text(x, t, 20, y + 12, C.gold, 16, 'left'); box(x, 20, y + 26, 1140, h - 32, r % 2 ? C.cell2 : C.cell); fr.slice(0, n).forEach((f, i) => { const img = f.r || f, px = 76 + i * 113, py = y + h - 12; spr(x, img, px, r === 1 ? py + 4 : py, s); for (const [a, b] of f.tag?.sticks || []) { x.fillStyle = '#ff5cb0'; pline(x, px + a[0] * s, py + a[1] * s, px + b[0] * s, py + b[1] * s, 5); x.fillStyle = '#fff'; pline(x, px + a[0] * s + 1, py + a[1] * s, px + b[0] * s + 1, py + b[1] * s, 2); } }); y += h + 14; });
}
window.ready = true;
