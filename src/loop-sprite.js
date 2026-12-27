// アニメーション再生の中核（描画には一切依存しないので、Node でもそのままテストできる）

export const START = { SAME: 'same', RANDOM: 'random', WAVE: 'wave' };

export const defaultConfig = () => ({
  start: START.RANDOM,
  spread: 0, // 再生速度のばらつき。0 = オフ、0.1 で 0.9〜1.1 倍
  wavePx: 216, // ウェーブ 1 つ分の長さ（ワールド px）
  randomProgress: true, // フレーム番号だけでなく「コマの途中」も乱数にする
  reroll: true, // ループに戻るたびに開始位置を取り直す
  skipSame: true, // 同じループを再生中なら play し直さない
});

const mod = (a, n) => ((a % n) + n) % n;

/**
 * 最小のフレームアニメーション再生機（Godot の AnimatedSprite2D 相当）
 * anims = { name: { count, fps, loop, durations? } }
 * durations は「1 コマ = 1」を基準にした各コマの相対的な長さ（省略時はすべて 1）
 */
export class FrameSprite {
  constructor(anims) {
    this.anims = anims;
    this.name = null;
    this.frame = 0;
    this.progress = 0; // 今のコマの進み具合 0〜1
    this.speedScale = 1;
    this.finished = false;
    this.switched = false; // この tick でコマが切り替わったか（計測用）
  }
  get anim() { return this.anims[this.name]; }

  // 多くのエンジンと同じく、play() は必ず先頭に戻る。
  // だから位置の指定は play() の「後」でなければ消えてしまう
  play(name) {
    this.name = name;
    this.frame = 0;
    this.progress = 0;
    this.finished = false;
  }
  setFrameAndProgress(frame, progress) {
    this.frame = frame;
    this.progress = progress;
  }
  duration(i) { return this.anim.durations ? this.anim.durations[i] : 1; }
  // ループ全体の長さ（コマ数換算）
  get length() {
    const a = this.anim;
    return a.durations ? a.durations.reduce((s, v) => s + v, 0) : a.count;
  }

  // ループ内の位置 0〜1 → (フレーム, 進行度)。コマの長さが不揃いでも正しく変換する
  seekPhase(phase) {
    let t = mod(phase, 1) * this.length;
    let i = 0;
    while (i < this.anim.count - 1 && t >= this.duration(i)) t -= this.duration(i++);
    this.setFrameAndProgress(i, Math.min(t / this.duration(i), 0.999999));
  }
  // 現在位置を 0〜1 で返す
  get phase() {
    let t = this.progress * this.duration(this.frame);
    for (let i = 0; i < this.frame; i++) t += this.duration(i);
    return t / this.length;
  }

  update(dt) {
    this.switched = false;
    if (!this.name || this.finished) return;
    const a = this.anim;
    this.progress += (dt * a.fps * this.speedScale) / this.duration(this.frame);
    while (this.progress >= 1 - 1e-9) {
      const rest = Math.max(0, this.progress - 1) * this.duration(this.frame);
      if (this.frame + 1 >= a.count && !a.loop) {
        this.progress = 0.999999;
        this.finished = true;
        return;
      }
      this.frame = (this.frame + 1) % a.count;
      this.progress = rest / this.duration(this.frame);
      this.switched = true;
    }
  }
}

/**
 * 群衆用スプライト。ループは loop()、ワンショットは once() で再生する
 *   cfg   … defaultConfig() 形式の設定（群衆全体で共有してよい）
 *   rng   … この個体専用の乱数関数
 *   getX  … ワールド x 座標を返す関数（ウェーブ用）
 *   clock … { time } 群衆全体で共有するゲーム内時計。ポーズ中は止まる
 */
export class CrowdSprite extends FrameSprite {
  constructor(anims, { cfg, rng, getX = () => 0, clock = { time: 0 } }) {
    super(anims);
    this.cfg = cfg;
    this.rng = rng;
    this.getX = getX;
    this.clock = clock;
    this.speedRoll = rng() * 2 - 1; // 速度の個体差は生まれたときに 1 回だけ決める
    this.started = false;
  }
  get mySpeed() { return 1 + this.speedRoll * this.cfg.spread; }

  loop(name, varySpeed = true) {
    const { cfg } = this;
    // 毎 tick 呼ばれても平気なように、同じループなら何もしない
    if (cfg.skipSame && this.name === name && !this.finished) return;

    this.speedScale = varySpeed && cfg.start !== START.WAVE ? this.mySpeed : 1;
    this.play(name); // 必ず先に play、その後で位置を決める
    const first = !this.started;
    this.started = true;
    if (!cfg.reroll && !first) return; // 「最初の 1 回だけ」の実装を再現するための分岐

    if (cfg.start === START.RANDOM) {
      this.seekPhase(this.rng());
      if (!cfg.randomProgress) this.progress = 0;
    } else if (cfg.start === START.WAVE) {
      const loops = (this.clock.time * this.anim.fps) / this.length;
      this.seekPhase(loops - this.getX() / cfg.wavePx);
    }
  }

  // 攻撃・被弾・ジャンプなど。必ず先頭のコマから、等速で
  once(name) {
    this.speedScale = 1;
    this.play(name);
  }

  // 設定変更時に最初からやり直す
  restart(name, varySpeed = true) {
    this.name = null;
    this.started = false;
    this.loop(name, varySpeed);
  }
}

/**
 * 同期度（蔵本モデルの秩序変数）。位相を単位円上の点とみなした平均ベクトルの長さ
 * 1 = 全員同じコマ、0 付近 = 完全にばらけている
 */
export function orderParameter(phases) {
  if (!phases.length) return { r: 0, angle: 0 };
  let c = 0, s = 0;
  for (const p of phases) { c += Math.cos(p * Math.PI * 2); s += Math.sin(p * Math.PI * 2); }
  c /= phases.length; s /= phases.length;
  return { r: Math.hypot(c, s), angle: Math.atan2(s, c) };
}
