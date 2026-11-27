/**
 * ============================================================================
 * FLOCK CRUSH · 粉碎鸟群 —— 关卡 / 难度曲线配置
 * ----------------------------------------------------------------------------
 * 本作为无尽生存玩法（与原作一致）：没有离散关卡，难度随时间通过
 * 「生成间隔衰减」自然爬升。这里将原作的隐式曲线显式化为配置，
 * 并定义分段的节奏描述（仅用于 HUD 难度显示与埋点分段，不影响手感）。
 * ============================================================================
 */
export const LEVELS = {
  /** 难度分段（按游戏内秒数），仅用于展示与埋点 */
  stages: [
    { id: 'warmup',  afterSec: 0,   nameKey: 'stage1' },
    { id: 'rush',    afterSec: 30,  nameKey: 'stage2' },
    { id: 'storm',   afterSec: 75,  nameKey: 'stage3' },
    { id: 'frenzy',  afterSec: 135, nameKey: 'stage4' },
  ],

  /**
   * 生成间隔曲线（原作公式，锁定）：
   *   每次生成后 nbfr = (nbfr - keep) * decay + keep
   *   init = spawnStart, floor = spawnFloor
   * 数值与 game.config.play 中保持一致（单一事实源在 game.config）。
   */
  spawnCurve: { init: 100, keep: 13, decay: 0.996, floor: 13 },
};
