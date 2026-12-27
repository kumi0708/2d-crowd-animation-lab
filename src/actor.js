// 群衆の 1 体。待機ループ → 驚く（ワンショット）→ 走る → 戻る → 待機ループ、を管理する
import { CrowdSprite } from './loop-sprite.js';
import { actorRng } from './rng.js';

export const RUN_TIME = 0.75; // 走って離れる時間（戻りも同じ）

export class Actor {
  // sheet: { anims, walkSpeed?, runSpeed? }
  constructor({ id, x, y, sheet, variant = 0, dir = 1, primary = true, extra = {} }) {
    Object.assign(this, { id, x, y, homeX: x, homeY: y, sheet, variant, dir, homeDir: dir, primary }, extra);
    this.state = 'rest';
    this.rest = 'idle';
    this.walkMode = 'normal';
  }

  attach(cfg, seed, clock) {
    this.cfg = cfg;
    this.x = this.homeX;
    this.y = this.homeY;
    this.dir = this.homeDir;
    this.state = 'rest';
    this.sprite = new CrowdSprite(this.sheet.anims, { cfg, rng: actorRng(seed, this.id), getX: () => this.x, clock });
    this.playRest();
  }

  // 歩行は足が滑るので、既定では速度を変えない
  get varySpeed() { return this.rest !== 'walk' || this.walkMode !== 'normal'; }
  playRest() { this.sprite.loop(this.rest, this.varySpeed); }

  startle(runDir = 0) {
    if (this.state !== 'rest') return;
    this.state = 'once';
    this.runDir = runDir || this.dir;
    this.sprite.once('startle');
  }

  update(dt, bounds) {
    const s = this.sprite;
    s.update(dt);
    switch (this.state) {
      case 'rest':
        // ゲームの AI と同じく「待機せよ」と毎 tick 要求する。skipSame がこれを無害にする
        this.playRest();
        if (this.rest === 'walk') {
          const k = this.walkMode === 'scaled' ? s.speedScale : 1;
          this.x += this.dir * this.sheet.walkSpeed * k * dt;
          const [x0, x1] = bounds, m = 24;
          if (this.x > x1 + m) this.x = x0 - m;
          if (this.x < x0 - m) this.x = x1 + m;
        }
        break;
      case 'once':
        if (s.finished) {
          if (this.sheet.runSpeed) {
            this.state = 'out';
            this.timer = RUN_TIME;
            this.dir = this.runDir;
            s.loop('run', false);
          } else this.toRest();
        }
        break;
      case 'out':
      case 'back':
        this.x += this.dir * this.sheet.runSpeed * dt;
        this.timer -= dt;
        if (this.timer <= 0) {
          if (this.state === 'out') {
            this.state = 'back';
            this.timer = RUN_TIME;
            this.dir = -this.dir;
          } else this.toRest();
        }
        break;
    }
  }
  toRest() {
    this.state = 'rest';
    if (this.rest !== 'walk' && this.sheet.runSpeed) { this.x = this.homeX; }
    this.dir = this.homeDir;
    this.playRest();
  }
}
