/**
 * ============================================================================
 * loop.js —— 固定步长主循环（20ms/帧，与原作一致）
 * ----------------------------------------------------------------------------
 * 原作以「时间累加 + while(ltm < ftm)」驱动固定 20ms 步长，落后超过 10 帧
 * 直接放弃补偿。这里用等价的 accumulator 实现同样的节奏与补偿上限，
 * 保证手感与原作 1:1（渲染 rAF，逻辑 step 固定）。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';

export class GameLoop {
  /**
   * @param {(step:number)=>void} stepFn 每个逻辑帧回调（step = 1 帧）
   * @param {(alpha:number)=>void} [renderFn] 渲染回调（每 rAF）
   */
  constructor(stepFn, renderFn) {
    this.stepFn = stepFn;
    this.renderFn = renderFn;
    this.stepMs = GAME_CONFIG.play.stepMs;
    this.maxCatchUp = GAME_CONFIG.play.maxCatchUp;
    this._acc = 0;
    this._last = 0;
    this._running = false;
    this._raf = 0;
  }

  _frame = (now) => {
    if (!this._running) return;
    this._raf = requestAnimationFrame(this._frame);
    let delta = now - this._last;
    this._last = now;
    if (delta > this.stepMs * this.maxCatchUp) delta = this.stepMs * this.maxCatchUp;
    this._acc += delta;
    let steps = 0;
    while (this._acc >= this.stepMs && steps < this.maxCatchUp) {
      this._acc -= this.stepMs;
      steps++;
      this.stepFn(this.stepMs / 1000);
    }
    if (this.renderFn) this.renderFn(this._acc / this.stepMs);
  };

  start() {
    if (this._running) return;
    this._running = true;
    this._last = performance.now();
    this._raf = requestAnimationFrame(this._frame);
  }

  stop() {
    this._running = false;
    cancelAnimationFrame(this._raf);
  }
}
