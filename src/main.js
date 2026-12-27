import { START, defaultConfig, orderParameter } from './loop-sprite.js';
import { drawMeters, FONT } from './meters.js';
import { newCanvas } from './raster.js';
import { W, H } from './paint.js';
import { TEXT, INFO } from './i18n.js';
import { FarmScene } from './scenes/farm.js';
import { LiveScene } from './scenes/live.js';
import { ReefScene } from './scenes/reef.js';

const Q = new URLSearchParams(location.search);
const CAPTURE = Q.has('capture'); // README 用の撮影モード（自動では進めない）
const VS = +(Q.get('scale') || 3); // 低解像度画面を何倍で表示するか
const DT = 1 / 60;
const COLOR = { same: '#ff7a6b', random: '#6bf0b0', wave: '#6bb8ff' };
const SCENES = { farm: FarmScene, live: LiveScene, reef: ReefScene };
const SPEEDS = [1, 0.5, 0.25];
let lang = (Q.get('lang') || localStorage.getItem('crowd-lang') || (navigator.language.startsWith('ja') ? 'ja' : 'en')) === 'en' ? 1 : 0;
const tr = (k) => TEXT[k][lang];
const $ = (id) => document.getElementById(id);

const state = {
  scene: Q.get('scene') in SCENES ? Q.get('scene') : 'farm',
  mode: Q.get('mode') in INFO ? Q.get('mode') : 'compare', // compare | same | random | wave
  spread: 0, wavePx: 216, randomProgress: true, reroll: true, skipSame: true,
  motion: 'idle', // idle | walk | slip | scaled
  debug: false, speed: 1, paused: false, seed: 1,
};

const view = $('view'), vctx = view.getContext('2d');
view.width = W * VS; view.height = H * VS;
const low = newCanvas(W, H), l = low.getContext('2d');
const glowC = newCanvas(W, H), g = glowC.getContext('2d');
const vignette = (() => {
  const c = newCanvas(W, H), x = c.getContext('2d'), gr = x.createRadialGradient(W / 2, H / 2, 130, W / 2, H / 2, 300);
  gr.addColorStop(0, 'rgba(8,4,24,0)'); gr.addColorStop(1, 'rgba(8,4,24,.55)');
  x.fillStyle = gr; x.fillRect(0, 0, W, H); return c;
})();

const cache = {};
let scene, groups = [], ripples = [];
const clock = { time: 0 }; // 群衆が共有するゲーム内時計。一時停止すれば止まる

function setup() {
  scene = cache[state.scene] ||= new SCENES[state.scene]();
  const starts = state.mode === 'compare' ? [START.SAME, START.RANDOM] : [state.mode];
  scene.compare = starts.length > 1;
  groups = starts.map((start, i) => ({
    start, color: COLOR[start], actors: [], hist: { r: [], sw: [] },
    bounds: starts.length > 1 ? [i * 240, i * 240 + 240] : [0, W],
    cfg: { ...defaultConfig(), start, spread: state.spread, wavePx: state.wavePx, randomProgress: state.randomProgress, reroll: state.reroll, skipSame: state.skipSame },
  }));
  for (const a of scene.actors) {
    const gr = groups[groups.length > 1 && a.homeX >= 240 ? 1 : 0];
    a.rest = scene.hasWalk && state.motion !== 'idle' ? 'walk' : 'idle';
    a.walkMode = state.motion === 'walk' || state.motion === 'idle' ? 'normal' : state.motion;
    a.attach(gr.cfg, state.seed, clock);
    gr.actors.push(a);
  }
  groups.forEach(measure);
}

function measure(gr) {
  const points = [];
  let sw = 0;
  for (const a of gr.actors) {
    if (!a.primary || a.state !== 'rest') continue;
    const s = a.sprite;
    points.push({ x: a.x, phase: s.phase, frame: s.frame });
    if (s.switched) sw++;
  }
  gr.stats = { points, sw, ...orderParameter(points.map((p) => p.phase)) };
  if (!points.length) gr.stats.r = null; // 全員が驚いている間は測る対象がいない
}

const fmtR = (r) => (r === null ? '--' : r.toFixed(2));
let ticks = 0;
function tick() {
  clock.time += DT;
  ticks++;
  for (const gr of groups) {
    for (const a of gr.actors) a.update(DT, gr.bounds);
    measure(gr);
    gr.hist.sw.push(gr.stats.sw); if (gr.hist.sw.length > 90) gr.hist.sw.shift();
    if (ticks % 3 === 0) { gr.hist.r.push(gr.stats.r); if (gr.hist.r.length > 240) gr.hist.r.shift(); }
  }
  ripples = ripples.filter((r) => (r.t += DT) < 0.5);
}

const byDepth = (a, b) => (a.z || 0) - (b.z || 0) || a.y - b.y;
function draw() {
  const t = clock.time;
  l.globalAlpha = 1; l.imageSmoothingEnabled = false;
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  scene.drawBack(l, g, t);
  const clip = groups.length > 1 && scene.id === 'farm';
  for (const gr of clip ? groups : [{ actors: scene.actors, bounds: [0, W] }]) {
    l.save();
    if (clip) { l.beginPath(); l.rect(gr.bounds[0], 0, 240, H); l.clip(); }
    const list = [...gr.actors].sort(byDepth);
    scene.drawShadows(l, list);
    for (const a of list) scene.drawActor(l, g, a, t);
    l.restore();
  }
  for (const r of ripples) { l.strokeStyle = `rgba(255,255,255,${1 - r.t * 2})`; l.lineWidth = 1; l.beginPath(); l.ellipse(r.x, r.y, 12 + r.t * 100, (12 + r.t * 100) * 0.6, 0, 0, 7); l.stroke(); }
  scene.drawFront(l, g, t);

  vctx.globalCompositeOperation = 'source-over'; vctx.imageSmoothingEnabled = false;
  vctx.drawImage(low, 0, 0, view.width, view.height);
  vctx.globalCompositeOperation = 'screen'; vctx.imageSmoothingEnabled = true;
  vctx.drawImage(glowC, 0, 0, view.width, view.height);
  vctx.globalCompositeOperation = 'source-over';
  vctx.drawImage(vignette, 0, 0, view.width, view.height);
  drawOverlay();
}

function tag(x, y, s, color, size = 11, align = 'center') {
  const px = size * VS;
  vctx.font = `${px}px ${FONT}`; vctx.textAlign = 'left'; vctx.textBaseline = 'middle';
  const w = vctx.measureText(s).width + px * 0.9, X = align === 'center' ? x * VS - w / 2 : align === 'right' ? x * VS - w : x * VS;
  vctx.fillStyle = 'rgba(12,8,28,.78)'; vctx.fillRect(X, y * VS, w, px * 1.55);
  vctx.fillStyle = color; vctx.fillRect(X, y * VS, 1 * VS, px * 1.55);
  vctx.fillText(s, X + px * 0.5, (y + 0.03) * VS + px * 0.78);
}
function drawOverlay() {
  if (state.debug) {
    vctx.font = `${8 * VS}px ${FONT}`; vctx.textAlign = 'center'; vctx.textBaseline = 'middle';
    for (const gr of groups) for (const a of gr.actors) {
      if (!a.primary || (scene.id === 'reef' && a.kind === 'kelp')) continue;
      const x = a.x * VS, y = (a.y - scene.labelY(a)) * VS, on = a.state === 'rest';
      vctx.fillStyle = on ? `hsl(${a.sprite.phase * 360} 85% 68%)` : '#ffffff';
      vctx.fillRect(x - 6 * VS, y - 4.5 * VS, 12 * VS, 9 * VS);
      vctx.fillStyle = '#140c24'; vctx.fillText(on ? a.sprite.frame : '!', x, y + VS * 0.4);
    }
    if (state.mode === 'wave') { // 波長のものさし
      const y = (H - 9) * VS; vctx.fillStyle = COLOR.wave;
      for (let x = 0; x < W; x += state.wavePx) { vctx.fillRect((x + 1) * VS, y, (state.wavePx - 2) * VS, VS); vctx.fillRect((x + 1) * VS, y - 3 * VS, VS, 7 * VS); }
      tag(state.wavePx / 2, H - 19, `${state.wavePx}px`, COLOR.wave, 8);
    }
  }
  if (Q.has('nolabels')) return;
  if (groups.length > 1) {
    vctx.fillStyle = 'rgba(255,255,255,.85)'; vctx.fillRect(240 * VS - VS / 2, 0, VS, view.height);
    groups.forEach((gr, i) => tag(120 + i * 240, 7, `${tr(gr.start)}  ${tr('sync')} ${fmtR(gr.stats.r)}`, gr.color));
  } else tag(7, 7, `${tr(state.mode)}  ${tr('sync')} ${fmtR(groups[0].stats.r)}`, groups[0].color, 11, 'left');
  if (state.speed !== 1 || state.paused) tag(W - 7, H - 22, state.paused ? tr('pause') : `×${state.speed}`, '#ffd27a', 9, 'right');
}

// ---- 計測パネル ----
const meters = $('meters'), mctx = meters.getContext('2d');
function drawPanel() {
  const w = meters.clientWidth, narrow = w < 760, h = narrow ? 560 : 196, dpr = Math.max(1, window.devicePixelRatio || 1);
  if (meters.width !== Math.round(w * dpr) || meters.height !== Math.round(h * dpr)) { meters.width = Math.round(w * dpr); meters.height = Math.round(h * dpr); meters.style.height = h + 'px'; }
  mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawMeters(mctx, w, h, groups, tr, narrow ? 'narrow' : 'wide');
}

// ---- 操作 ----
function startleAll() {
  for (const a of scene.actors) a.startle(a.homeX % 2 ? 1 : -1);
}
function startleAt(x, y) {
  ripples.push({ x, y, t: 0 });
  for (const a of scene.actors) {
    const ax = a.px ?? a.x, ay = (a.py ?? a.y) - (scene.id === 'live' ? 30 : a.kind === 'jelly' ? 34 : 12);
    if (Math.hypot(ax - x, (ay - y) * 1.3) < 62) a.startle(ax < x ? -1 : 1);
  }
}
function set(patch) {
  const needScene = patch.scene && !cache[patch.scene];
  const apply = () => {
    Object.assign(state, patch);
    if (Object.keys(patch).some((k) => !['debug', 'speed', 'paused'].includes(k))) setup();
    syncUI();
    document.body.classList.remove('loading');
  };
  if (needScene && !CAPTURE) { document.body.classList.add('loading'); setTimeout(apply, 30); } else apply();
}

const chips = [];
function chip(parent, label, on, click, cls = 'chip') {
  const b = document.createElement('button'); b.className = cls; b.type = 'button';
  b.addEventListener('click', click); $(parent).append(b);
  chips.push(() => { b.innerHTML = label(); const v = on(); b.classList.toggle('on', !!v); b.setAttribute('aria-pressed', !!v); });
}
Object.keys(SCENES).forEach((s, i) => chip('scenes', () => `<i>${'QWE'[i]}</i>${tr(s)}`, () => state.scene === s, () => set({ scene: s })));
['compare', 'same', 'random', 'wave'].forEach((m, i) => chip('modes', () => `<span class="k">${i + 1}</span><span class="n">${tr(m)}</span><span class="s">${tr(m + 'S')}</span>`, () => state.mode === m, () => set({ mode: m }), 'mode-btn ' + m));
chip('actions', () => tr('startle'), () => false, startleAll, 'chip primary');
chip('actions', () => tr('debug'), () => state.debug, () => set({ debug: !state.debug }));
chip('actions', () => `${tr('speed')} ×${state.speed}`, () => state.speed !== 1, () => cycleSpeed());
chip('actions', () => tr('pause'), () => state.paused, () => set({ paused: !state.paused }));
chip('actions', () => `${tr('seed')} ${state.seed}`, () => false, () => set({ seed: state.seed + 1 }));
['idle', 'walk', 'slip', 'scaled'].forEach((m) => chip('motions', () => tr(m), () => state.motion === m, () => set({ motion: m, spread: m === 'slip' || m === 'scaled' ? Math.max(state.spread, 0.3) : state.spread })));
['randomProgress', 'reroll', 'skipSame'].forEach((k) => chip('pitfalls', () => `<b></b>${tr(k)}`, () => state[k], () => set({ [k]: !state[k] }), 'chip toggle'));
const cycleSpeed = () => set({ speed: SPEEDS[(SPEEDS.indexOf(state.speed) + 1) % SPEEDS.length] });
$('spread').addEventListener('input', (e) => set({ spread: +e.target.value }));
$('wave').addEventListener('input', (e) => set({ wavePx: +e.target.value }));
$('lang').addEventListener('click', () => { lang = 1 - lang; localStorage.setItem('crowd-lang', lang ? 'en' : 'ja'); syncUI(); });
view.addEventListener('pointerdown', (e) => { const r = view.getBoundingClientRect(); startleAt(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H); });
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); if (!e.repeat) startleAll(); }
  else if ('1234'.includes(k)) set({ mode: ['compare', 'same', 'random', 'wave'][k - 1] });
  else if ('qwe'.includes(k)) set({ scene: Object.keys(SCENES)['qwe'.indexOf(k)] });
  else if (k === 'd') set({ debug: !state.debug });
  else if (k === 's') cycleSpeed();
  else if (k === 'p') set({ paused: !state.paused });
});

function syncUI() {
  document.documentElement.lang = lang ? 'en' : 'ja';
  document.title = tr('title');
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = tr(e.dataset.t); });
  $('readme').href = `https://github.com/kumi0708/2d-crowd-animation-lab${lang ? '/blob/main/README.en.md' : '#readme'}`;
  chips.forEach((f) => f());
  $('spread').value = state.spread; $('wave').value = state.wavePx;
  $('spread-v').textContent = state.spread ? `${(1 - state.spread).toFixed(2)}〜${(1 + state.spread).toFixed(2)}` : tr('off');
  $('wave-v').textContent = `${state.wavePx}px`;
  $('spread').disabled = state.mode === 'wave'; $('wave').disabled = state.mode !== 'wave';
  $('motion-group').hidden = !scene.hasWalk;
  const [desc, spec] = INFO[state.mode][lang];
  $('info-name').textContent = tr(state.mode); $('info-name').style.color = COLOR[state.mode] || '#ffd27a';
  $('info-desc').textContent = desc;
  $('info-spec').replaceChildren(...spec.map((s) => Object.assign(document.createElement('li'), { textContent: s })));
}

let last = 0, acc = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  if (!state.paused) { acc += dt * state.speed; while (acc >= DT) { tick(); acc -= DT; } }
  draw(); drawPanel();
  requestAnimationFrame(loop);
}
setup(); syncUI(); draw(); drawPanel();
document.body.classList.remove('loading');
if (!CAPTURE) requestAnimationFrame(loop);
// 合成の途中経過を取り出す（README の図と、仕組みを覗いてみたい人のため）
const layer = (k) => {
  const c = newCanvas(W * 2, H * 2), x = c.getContext('2d');
  x.imageSmoothingEnabled = false; x.fillStyle = k === 'shadow' ? '#d8c8b0' : '#000'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage({ back: scene.back, shadow: scene.shadow || low, low, glow: glowC }[k], 0, 0, c.width, c.height);
  return c.toDataURL();
};
window.lab = { layer, state, set, view, meters, startleAll, startleAt, draw, clock, get groups() { return groups; }, get scene() { return scene; }, run(n) { for (let i = 0; i < n; i++) tick(); draw(); drawPanel(); } };
document.fonts.ready.then(() => { draw(); drawPanel(); window.ready = true; });
