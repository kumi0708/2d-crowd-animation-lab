// 記事が挙げている確認項目をそのままテストにしたもの:  node --test tools/
import test from 'node:test';
import assert from 'node:assert/strict';
import { CrowdSprite, FrameSprite, START, defaultConfig, orderParameter } from '../src/loop-sprite.js';
import { actorRng } from '../src/rng.js';

const ANIMS = {
  idle: { count: 20, fps: 10, loop: true },
  walk: { count: 8, fps: 12, loop: true },
  attack: { count: 6, fps: 12, loop: false },
  uneven: { count: 4, fps: 10, loop: true, durations: [5, 1, 1, 3] },
};
const DT = 1 / 60;
function crowd(n, over = {}, clock = { time: 0 }, seed = 1) {
  const cfg = { ...defaultConfig(), ...over };
  return Array.from({ length: n }, (_, i) => {
    const s = new CrowdSprite(ANIMS, { cfg, rng: actorRng(seed, i), getX: () => i * 24, clock });
    s.loop('idle');
    return s;
  });
}
const phases = (c) => c.map((s) => s.phase);

test('SAME: 25 体が 10 秒間ずっと同じコマ', () => {
  const c = crowd(25, { start: START.SAME });
  for (let t = 0; t < 600; t++) {
    c.forEach((s) => s.update(DT));
    assert.ok(c.every((s) => s.frame === c[0].frame));
  }
  assert.ok(orderParameter(phases(c)).r > 0.999);
});

test('RANDOM: 2000 体で各コマの使用率が 3〜7%、位相差は時間が経っても不変', () => {
  const c = crowd(2000);
  const hist = new Array(20).fill(0);
  c.forEach((s) => hist[s.frame]++);
  hist.forEach((n) => assert.ok(n / 2000 > 0.03 && n / 2000 < 0.07, String(n)));
  const d0 = (c[1].phase - c[0].phase + 1) % 1;
  for (let t = 0; t < 600; t++) c.forEach((s) => s.update(DT));
  assert.ok(Math.abs(((c[1].phase - c[0].phase + 1) % 1) - d0) < 1e-6);
  assert.ok(orderParameter(phases(c)).r < 0.06);
});

test('進行度も乱数にすると切り替わりが全 tick に分散し、フレームだけだと 6 tick に 1 回へ集中', () => {
  const peak = (randomProgress) => {
    const c = crowd(600, { randomProgress });
    let max = 0;
    for (let t = 0; t < 60; t++) { c.forEach((s) => s.update(DT)); max = Math.max(max, c.filter((s) => s.switched).length); }
    return max;
  };
  assert.equal(peak(false), 600);
  assert.ok(peak(true) < 160); // 理想値は 600 / 6 = 100
});

test('loop() を毎 tick 呼んでも再スタートしない', () => {
  const [a] = crowd(1), [b] = crowd(1);
  for (let t = 0; t < 300; t++) { a.update(DT); a.loop('idle'); b.update(DT); }
  assert.equal(a.phase, b.phase);
});

test('速度: spread 0.1 で 0.9〜1.1、spread 0・攻撃・ウェーブは 1.0', () => {
  const c = crowd(500, { spread: 0.1 });
  assert.ok(c.every((s) => s.speedScale >= 0.9 && s.speedScale <= 1.1));
  assert.ok(Math.max(...c.map((s) => s.speedScale)) > 1.08);
  c.forEach((s) => s.once('attack'));
  assert.ok(c.every((s) => s.speedScale === 1 && s.frame === 0 && s.progress === 0));
  c.forEach((s) => s.loop('walk', false));
  assert.ok(c.every((s) => s.speedScale === 1));
  assert.ok(crowd(50, { spread: 0.1, start: START.WAVE }).every((s) => s.speedScale === 1));
  assert.ok(crowd(50).every((s) => s.speedScale === 1));
});

test('WAVE: 1 波長離れた 2 体は一致し、後から現れた個体も波に乗る', () => {
  const clock = { time: 0 };
  const c = crowd(10, { start: START.WAVE }, clock); // 24px 間隔 → 9 体で 216px
  const same = (a, b) => { const d = Math.abs(a.phase - b.phase) % 1; return Math.min(d, 1 - d) * 20 < 0.02; };
  for (let t = 0; t < 437; t++) { clock.time += DT; c.forEach((s) => s.update(DT)); }
  assert.ok(same(c[0], c[9]));
  const late = crowd(10, { start: START.WAVE }, clock);
  assert.ok(late.every((s, i) => same(s, c[i])));
});

test('全員同時に驚かせても、振り直しありなら再びばらける / なしなら揃ってしまう', () => {
  const run = (reroll) => {
    const c = crowd(300, { reroll });
    c.forEach((s) => { s.once('attack'); while (!s.finished) s.update(DT); s.loop('idle'); });
    return orderParameter(phases(c)).r;
  };
  assert.ok(run(true) < 0.15);
  assert.ok(run(false) > 0.999);
});

test('同じシードと ID なら同じ群衆を再現できる', () => {
  assert.deepEqual(phases(crowd(50, {}, undefined, 7)), phases(crowd(50, {}, undefined, 7)));
  assert.notDeepEqual(phases(crowd(50, {}, undefined, 7)), phases(crowd(50, {}, undefined, 8)));
});

test('コマの長さが不揃いでも seekPhase と phase は往復で一致し、長いコマほど選ばれやすい', () => {
  const s = new FrameSprite(ANIMS);
  s.play('uneven');
  const hist = [0, 0, 0, 0];
  for (let i = 0; i < 1000; i++) {
    s.seekPhase(i / 1000);
    assert.ok(Math.abs(s.phase - i / 1000) < 1e-6);
    hist[s.frame]++;
  }
  assert.deepEqual(hist.map((n) => Math.round(n / 100)), [5, 1, 1, 3]);
});
